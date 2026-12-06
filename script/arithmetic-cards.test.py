"""Independently calculate worked answers with exact fractions/decimals."""
import json
import re
from decimal import Decimal, ROUND_HALF_UP
from fractions import Fraction as F
from math import gcd, lcm, ceil
from pathlib import Path

expected = {
 'addition-regrouping': 487+356, 'subtraction-regrouping':602-278,
 'partial-products':23*14,'distributive':7*98,'zero-dividend':0/9,
 'round-up-groups':ceil(F(59,8)), 'precedence':6+4*3,
 'equal-precedence':F(24,6)*2, 'subtraction-order':15-6+2,
 'grouping':(6+4)*3, 'gcd':gcd(48,60), 'lcm':lcm(8,12),
 'equal-packs':gcd(48,60),'add-negative':-7+-5,'add-mixed':-9+14,
 'subtract-negative':4-(-7),'negative-product':-6*4,
 'negative-quotient':F(-42,-6),'temperature-change':9-(-4),
 'mixed-to-fraction':2+F(3,5),'fraction-to-mixed':F(17,4),
 'simplify-fraction':F(42,56),'add-fractions':F(2,3)+F(3,4),
 'subtract-fractions':F(5,6)-F(1,4),'multiply-fractions':F(3,5)*F(10,9),
 'fraction-of':F(3,8)*64,'divide-fractions':F(3,4)/F(2,5),
 'division-meaning-fraction':2/F(1,3),'mixed-subtraction':3+F(1,4)-1-F(5,6),
 'decimal-to-fraction':F('0.375'),'fraction-to-decimal':F(7,8),
 'decimal-add':F('4.07')+F('0.8'),'decimal-subtract':5-F('1.36'),
 'decimal-product':F('1.2')*F('0.35'),'decimal-division':F('4.8')/F('0.06'),
 'powers-ten-shift':F('0.046')*1000,
 'round-decimal':Decimal('9.995').quantize(Decimal('.01'),rounding=ROUND_HALF_UP),
 'part-part-whole':F(2,2+3),'unit-rate':F(180,6),'proportion':3*F(20,8),
 'percent-convert':F(3,8)*100,'small-percent':F('0.5')/100,
 'percent-of':F(15,100)*240,'find-percent':F(18,60)*100,
 'find-whole':42/F('0.35'),'percent-change':F(100-80,80)*100,
 'percent-decrease':F(100-80,100)*100,'successive-percent':200*F('1.1')*F('.9'),
 'discount':80*F('.75'),'reverse-percent':72/F('1.2'),
 'between-fractions':(F(1,3)+F(1,2))/2,'negative-exponent':F(2)**-3,
 'square-root':7,'mean':F(sum([6,9,11,14]),4),
 'weighted-mean':F(10*6+30*10,40),'unit-conversion':F(375,100),
 'area-product':13*4,'fraction-bar':F(3,8),'percent-grid':F(25,100),
}
for locale in ['en','es']:
 catalog=json.loads(Path(f'_data/knowledge_catalog/{locale}.json').read_text())
 topic=next(e for e in catalog['entries'] if e['id']=='formal-sciences/mathematics/arithmetic-and-number')
 cards={c['id']:c for c in topic['chunks']}
 for id,value in expected.items():
  answer=cards[id]['answer'].replace('−','-').replace(',','.')
  match=re.match(r'(-?\d+) (\d+/\d+)|(-?\d+/\d+|-?\d+(?:\.\d+)?)',answer)
  assert match, (locale,id,answer)
  actual=F(match[1])+F(match[2]) if match[1] else F(match[3])
  assert actual==F(value), (locale,id,actual,value)
 # Additional checks for answers expressed as equations or scientific notation.
 for id,value in [('power-product',2**3*2**4),('power-quotient',5**6//5**2),('power-of-power',(3**2)**3)]:
  assert f'= {value}.' in cards[id]['answer'], (locale,id)
 assert 2**3*3**2*5==360
 assert divmod(59,8)==(7,3)
 assert 7**2<50<8**2
 assert F(1,3)<expected['between-fractions']<F(1,2)
print(f'Arithmetic: {len(expected)+3} exact worked answers verified in each language.')
