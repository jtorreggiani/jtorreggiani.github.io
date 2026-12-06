const {loadCatalog} = require('./lib/knowledge_catalog.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const id = 'formal-sciences/computer-science/cybersecurity';
const siteRoot = process.env.KNOWLEDGE_SITE_DIR || '_site';
const read = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const sources = JSON.parse(fs.readFileSync('_data/knowledge_sources.yml', 'utf8').split('\n').slice(1).join('\n'));
const translations = read('_data/knowledge_sources_localized/es.json');
const copy = read('_data/site_copy/extra_es.json');
const search = fs.readFileSync('js/knowledge-topic-search.js', 'utf8');
let english;
for (const locale of ['en', 'es']) {
  const catalog = loadCatalog(locale);
  const topic = catalog.entries.find(e => e.id === id);
  const cards = topic.chunks;
  assert.equal(topic.parent_id, 'formal-sciences/computer-science');
  assert.ok(cards.length >= 222);
  assert.equal(new Set(cards.map(c => c.id)).size, cards.length);
  assert.equal(new Set(cards.map(c => c.question)).size, cards.length);
  const structure = cards.map(c => [c.id, c.type, c.source_ids, c.prerequisite_ids]);
  if (english) assert.deepEqual(structure, english);
  english = structure;
  // Check learner-facing text, including hidden answers and image descriptions.
  // SQL keywords and example data labels are not acronyms.
  const acronymDefinitions = {
    "NIST": "nist",
    "SP": "special-publication",
    "SHA-256": "sha256",
    "HTTP": "http",
    "HTTPS": "https",
    "OWASP": "owasp",
    "SQL": "sql",
    "HTML": "html",
    "URL": "url",
    "CVE": "cve-program",
    "CVSS": "cvss-system",
    "EPSS": "epss-system",
    "CISA": "cisa",
    "MITRE": "mitre",
    "ATT&CK": "attack-name",
    "FIPS": "fips",
    "ML-KEM": "ml-kem-name",
    "ML-DSA": "ml-dsa",
    "SLH-DSA": "slh-dsa",
    "CSF": "csf",
    "MFA": "mfa",
    "PKCE": "pkce",
    "TLS": "tls",
    "XSS": "xss",
    "CSP": "csp",
    "CSRF": "csrf",
    "SSRF": "ssrf",
    "SBOM": "sbom",
    "KEV": "kev",
    "RPO": "rpo",
    "RTO": "rto",
    "OT": "ot",
    "LLM": "llm",
    "DoS": "dos",
    "DDoS": "ddos",
    "IoT": "iot",
    "IT": "it",
    "TI": "it",
    "AI": "ai",
    "IA": "ai"
  };
  const learnerText = card => ['question','answer','term','text','alt'].map(k => card[k] || '').join(' ');
  for (const [acronym, definition] of Object.entries(acronymDefinitions)) {
    const pattern = new RegExp('\\b' + acronym + '\\b');
    const uses = cards.filter(card => pattern.test(learnerText(card)));
    if (!uses.length) continue; // Localized IT/TI and AI/IA differ.
    assert.equal(uses[0].id, definition, `${locale}: ${acronym} must be introduced first`);
    for (const card of uses.slice(1)) {
      assert.ok(card.prerequisite_ids.includes(definition), `${card.id}: missing ${acronym} prerequisite`);
    }
  }
  for (const card of cards) {
    for (const token of learnerText(card).match(/\b[A-Z][A-Z0-9]+(?:[&-][A-Z0-9]+)*\b/g) || []) {
      assert.ok(acronymDefinitions[token] || ['SELECT','FROM','WHERE','D1'].includes(token), `${card.id}: review undefined acronym ${token}`);
    }
  }
  const seen = new Set();
  for (const card of cards) {
    assert.ok(Array.isArray(card.prerequisite_ids), card.id);
    for (const pre of card.prerequisite_ids) assert.ok(seen.has(pre), `${card.id} needs earlier ${pre}`);
    seen.add(card.id);
    assert.ok(card.source_ids.length, card.id);
    for (const source of card.source_ids) {
      assert.ok(sources[source] && translations[source], source);
      assert.match(sources[source].url, /^https:\/\//);
      assert.match(sources[source].accessed, /^\d{4}-\d{2}-\d{2}$/);
      for (const field of ['title', 'locator']) assert.equal(copy[`citation:${source}:${field}`], translations[source][field]);
    }
    // Regression guards supplement editorial review; they do not prove recall quality.
    assert.ok(card.question.split(/\s+/).length <= 42, card.id);
    assert.ok(card.answer.split(/\s+/).length <= 42, card.id);
    if (card.type === 'cloze') assert.equal((card.text.match(/\{\{blank\}\}/g) || []).length, 1);
  }
  for (const core of ['risk','threat-model','authentication','authorization','passkey','oauth','encryption','tls','segmentation','zero-trust','injection','xss','csrf','ssrf','secure-development','supply-chain','shared-responsibility','container','cvss','epss','kev','incident','rpo','rto','ot','prompt-injection','agent-boundary','pqc','governance','privacy','test-authorization']) assert.ok(seen.has(core), core);
  for (const [exercise, prerequisite] of [['control','risk'],['two-passwords','mfa'],['token-theft','session-token'],['parameter-example','parameterization'],['alerts-diagram','precision'],['recovery-diagram','rpo'],['agent-boundary','least-privilege']]) {
    assert.ok(cards.find(c => c.id === exercise).prerequisite_ids.includes(prerequisite));
  }
  const dom = new JSDOM(fs.readFileSync(`${siteRoot}${topic.url}index.html`, 'utf8'), {runScripts: 'outside-only'});
  const {document, Event} = dom.window;
  assert.deepEqual([...document.querySelectorAll('.knowledge-chunk')].map(c => c.id), cards.map(c => 'chunk-'+c.id));
  assert.equal(document.querySelectorAll('.knowledge-chunk details[open]').length, 0);
  assert.equal(document.querySelectorAll('.knowledge-chunk img').length, 3);
  assert.ok(!document.body.textContent.includes('@@citation:'));
  for (const card of cards) {
    const article = document.getElementById('chunk-'+card.id);
    assert.equal(article.querySelector('h2').textContent, card.question);
    assert.ok(article.querySelector('details p').textContent.includes(card.answer));
    for (const source of card.source_ids) {
      const link = article.querySelector(`details a[href="#reference-${source}"]`);
      assert.ok(link, `${card.id}: hidden numbered citation`);
      assert.match(link.textContent, /\d/);
      assert.ok(document.getElementById('reference-'+source));
    }
    if (card.type === 'image') {
      const img = article.querySelector('img');
      assert.equal(img.alt, card.alt);
      assert.equal(img.getAttribute('src'), (locale === 'es' ? '/img/es/knowledge/' : '/img/knowledge/') + card.image.split('/').pop());
      assert.ok(fs.existsSync(siteRoot+img.getAttribute('src')));
    }
  }
  dom.window.eval(search);
  const input = document.querySelector('input[type=search]');
  const query = value => {input.value = value; input.dispatchEvent(new Event('input'));};
  const visible = () => [...document.querySelectorAll('.knowledge-chunks > li')].filter(li => !li.hidden);
  query(locale === 'en' ? 'post-quantum' : 'poscuántica');
  assert.ok(visible().some(li => li.querySelector('#chunk-pqc')));
  assert.ok(visible().length < cards.length);
  query('Argon2id');
  assert.ok(visible().some(li => li.querySelector('#chunk-slow-hash')));
  assert.equal(document.querySelectorAll('details[open]').length, 0);
  query('no-matching-cybersecurity-card-xyz');
  assert.equal(visible().length, 0);
  document.querySelector('.knowledge-search-clear').click();
  assert.equal(visible().length, cards.length);
  const disclosure = document.querySelector('#chunk-pqc details');
  disclosure.open = true;
  query('Argon2id'); query('');
  assert.equal(disclosure.open, true, 'Filtering preserves user disclosure state');
  const parent = new JSDOM(fs.readFileSync(`${siteRoot}${topic.url.replace('cybersecurity/','')}index.html`, 'utf8'));
  assert.ok(parent.window.document.querySelector(`.knowledge-card a[href="${topic.url}"]`));
  parent.window.close(); dom.window.close();
}
console.log('Cybersecurity: bilingual prerequisites, source metadata, built cards, citations, images, navigation, and search pass.');
