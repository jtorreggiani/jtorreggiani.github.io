#!/usr/bin/env python3
"""Local, cached English→Spanish translation of authored JSON/YAML content.
Run using the optional translation environment; never runs during a site build.
Protects markup, Liquid, formulas, code, identifiers, URLs and citation references.
"""
import argparse,copy,hashlib,html,json,re,time
from pathlib import Path
import yaml
ROOT=Path(__file__).resolve().parents[1]
CACHE=None
cache={}
NUMBERS=re.compile(r'[+−-]?\d+(?:[.,]\d+)*|[⁰¹²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉]+|[×÷±≤≥≈∝√∑∫πΔλμσθφΩ∞→⇒]')
def validate_numbers(source, translated):
 if NUMBERS.findall(source) != NUMBERS.findall(translated):
  raise ValueError('Translation changed numeric notation; review and correct the cache entry: '+source)
pending=set()
# Translate readable text between markup, retaining formulas and instructions verbatim.
PROTECTED=re.compile(r'(\{%.*?%\}|\{\{.*?\}\}|<!--.*?-->|<(?:var|code|pre|script|style)\b[^>]*>.*?</(?:var|code|pre|script|style)>|<[^>]+>)',re.S)
def plain(value):
 text=re.sub(r'\s+',' ',html.unescape(value)).strip()
 if not re.search(r'[A-Za-z]{3}',text):return value
 if text not in cache:pending.add(text);return value
 leading=value[:len(value)-len(value.lstrip())];trailing=value[len(value.rstrip()):]
 return leading+html.escape(cache[text],quote=False)+trailing

def rich(value):
 return ''.join(part if PROTECTED.fullmatch(part) else plain(part) for part in PROTECTED.split(value))
def block_translate(block):
 b=copy.deepcopy(block)
 if b['type'] not in ('code','script','template') and 'content' in b:b['content']=rich(b['content'])
 for k in ('alt','title','aria-label'):
  if k in b.get('attributes',{}):b['attributes'][k]=html.unescape(plain(b['attributes'][k]))
 if 'blocks' in b:b['blocks']=[block_translate(x) for x in b['blocks']]
 return b
TRANSLATED_FIELDS={'title','summary','definition','overview','example','term','def','q','a','category','note','headline','label','value','meta','description','highlights','caption','image_alt','link_label','status'}
def data_translate(value,key=''):
 if isinstance(value,dict):return {k:data_translate(v,k) for k,v in value.items()}
 if isinstance(value,list):return [data_translate(v,key) for v in value]
 if isinstance(value,str) and key in TRANSLATED_FIELDS:return rich(value)
 return value

def write_json(path,value):
 path.parent.mkdir(parents=True,exist_ok=True);path.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n')

def process(write=False):
 for p in sorted((ROOT/'_data/knowledge_content/en').glob('*.json')):
  if p.stem=='index':continue
  es=ROOT/'_data/knowledge_content/es'/p.name
  if es.exists() and json.loads(es.read_text()).get('translation_method')!='machine':continue
  d=json.loads(p.read_text());d['blocks']=[block_translate(b) for b in d['blocks']];d.update(locale='es',source_revision=hashlib.sha256(p.read_bytes()).hexdigest(),translation_method='machine',translation_model='Helsinki-NLP/opus-mt-en-es')
  if write:write_json(es,d)
 source=yaml.safe_load((ROOT/'_data/knowledge.yml').read_text())
 existing=json.loads((ROOT/'_data/knowledge_translations/es.json').read_text())
 overrides={}
 def nodes(items,parent=''):
  for node in items:
   ref='/'.join(filter(None,[parent,node['slug']]))
   content={k:v for k,v in node.items() if k not in ('subdisciplines','topics','learning_paths')}
   translated=data_translate(content)
   allowed={k:v for k,v in translated.items() if k in ('title','summary','definition','overview','example','terms','core','sources','category')}
   # Preserve previously authored translations, including the reviewed overviews.
   allowed.update({k:v for k,v in existing.get(ref,{}).items() if k!='_publication'})
   if 'subdisciplines' in node or 'topics' in node:
    revision=hashlib.sha256(json.dumps(content,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
    previous=existing.get(ref,{}).get('_publication',{}).get('source_revision')
    if previous and previous!=revision:raise ValueError('Reconcile stale overview translation before regeneration: '+ref)
    allowed['_publication']={'source_revision':revision}
   overrides[ref]=allowed
   for field in ('subdisciplines','topics','learning_paths'):
    if field in node:nodes(node[field],ref)
 nodes(source)
 if write:write_json(ROOT/'_data/knowledge_translations/es.json',overrides)
 foundations=yaml.safe_load((ROOT/'_data/knowledge_foundations.yml').read_text())
 translated={f['ref']:rich(f['note']) for f in foundations}
 if write:write_json(ROOT/'_data/knowledge_foundation_translations/es.json',translated)
 for name in ('resume','projects'):
  value=yaml.safe_load((ROOT/f'_data/{name}.yml').read_text());translated=data_translate(value)
  if write:
   def decoded(v):
    if isinstance(v,str):return html.unescape(v)
    if isinstance(v,list):return [decoded(x) for x in v]
    if isinstance(v,dict):return {k:decoded(x) for k,x in v.items()}
    return v
   target=ROOT/f'_data/{name}_localized/es.json'
   # These small datasets are manually reviewed; never overwrite them on reruns.
   if not target.exists():write_json(target,decoded(translated))
 for source_name,target_name in [('site_copy/en.json','site_copy/es.json'),('site_pages/en.json','site_pages/es.json'),('site_copy/extra_en.json','site_copy/extra_es.json')]:
  p=ROOT/'_data'/source_name
  if p.exists():
   obj=json.loads(p.read_text())
   def all_text(o):
    if isinstance(o,dict):return {k:all_text(v) for k,v in o.items()}
    if isinstance(o,list):return [all_text(v) for v in o]
    return rich(o) if isinstance(o,str) else o
   translated=all_text(obj)
   if write:
    reviewed = ROOT/'_data'/target_name.replace('.json', '.reviewed.json')
    if target_name == 'site_copy/es.json':reviewed=ROOT/'_data/site_copy/reviewed_es.json'
    if reviewed.exists():translated.update(json.loads(reviewed.read_text()))
    write_json(ROOT/'_data'/target_name,translated)

if __name__=='__main__':
 parser=argparse.ArgumentParser()
 parser.add_argument('--write',action='store_true')
 parser.add_argument('--model-dir',type=Path,required=True)
 parser.add_argument('--tokenizer-dir',type=Path,required=True)
 parser.add_argument('--cache',type=Path,required=True)
 args=parser.parse_args()
 CACHE=args.cache
 cache=json.loads(CACHE.read_text()) if CACHE.exists() else {}
 process(False)
 print(f'{len(pending)} uncached text segments ({sum(map(len,pending)):,} characters)',flush=True)
 if pending:
  import ctranslate2
  from transformers import MarianTokenizer
  tokenizer=MarianTokenizer.from_pretrained(str(args.tokenizer_dir),local_files_only=True)
  translator=ctranslate2.Translator(str(args.model_dir),device='cpu',compute_type='int8',inter_threads=4,intra_threads=2)
  texts=sorted(pending,key=len)
  start=time.monotonic()
  for offset in range(0,len(texts),96):
   batch=texts[offset:offset+96]
   tokens=[tokenizer.convert_ids_to_tokens(tokenizer.encode(t)) for t in batch]
   if any(len(t)>480 for t in tokens):raise RuntimeError('Long segment requires splitting; never truncate content')
   results=translator.translate_batch(tokens,beam_size=2,max_batch_size=2048,batch_type='tokens',max_decoding_length=512)
   for text,result in zip(batch,results):
    translated=tokenizer.decode(tokenizer.convert_tokens_to_ids(result.hypotheses[0]),skip_special_tokens=True)
    if not translated.strip():raise RuntimeError('Empty translation: '+text)
    validate_numbers(text,translated)
    cache[text]=translated
   CACHE.write_text(json.dumps(cache,ensure_ascii=False))
   print(f'Translated {min(offset+96,len(texts))}/{len(texts)} in {time.monotonic()-start:.0f}s',flush=True)
 pending.clear();process(False)
 if pending:raise RuntimeError('Uncached translation fragments remain')
 if args.write:process(True);print('Translated sources written.',flush=True)
