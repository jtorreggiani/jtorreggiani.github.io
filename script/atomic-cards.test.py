"""Independently calculate the atomic-theory exercises from their authored inputs."""
import json
import re
from fractions import Fraction
from pathlib import Path

def numbers(text):
    return [Fraction(n) for n in re.findall(r'(?<![\w])\d+(?:\.\d+)?', text)]

for locale in ('en', 'es'):
    catalog = json.loads(Path(f'_data/knowledge_catalog/{locale}.json').read_text())
    topic = next(t for t in catalog['entries'] if t['id'].endswith('/atomic-theory'))
    cards = {c['id']: c for c in topic['chunks']}
    def check(id, value):
        assert numbers(cards[id]['answer'])[0] == value, (locale, id, value)
    # Decode the isotope notation rather than copy the answer.
    isotope = re.search(r'([⁰¹²³⁴⁵⁶⁷⁸⁹]+)([₀₁₂₃₄₅₆₇₈₉]+)C', cards['carbon-neutrons']['question'])
    a = int(isotope[1].translate(str.maketrans('⁰¹²³⁴⁵⁶⁷⁸⁹','0123456789')))
    z = int(isotope[2].translate(str.maketrans('₀₁₂₃₄₅₆₇₈₉','0123456789')))
    check('carbon-neutrons', a-z)
    for id, charge in [('magnesium-electrons',2),('chloride-electrons',-1)]:
        z = int(re.search(r'Z = (\d+)', cards[id]['question'])[1])
        check(id,z-charge)
    check('oxygen-electrons', numbers(cards['oxygen-electrons']['question'])[0])
    fraction1,mass1,fraction2,mass2 = numbers(cards['average-example']['question'])
    assert fraction1 + fraction2 == 100
    check('average-example',(fraction1*mass1+fraction2*mass2)/100)
    x,y,_ = numbers(cards['ratio-example']['question'])
    ratio = re.search(r'(\d+):(\d+)',cards['ratio-example']['answer'])
    assert Fraction(int(ratio[1]),int(ratio[2])) == x/y
    # Read actual drawn levels; the transition goes from the first to the second.
    svg=Path('img/'+('es/' if locale=='es' else '')+'knowledge/atomic-energy-diagram.svg').read_text()
    levels=[-int(n) for n in re.findall(r'>−(\d+)</text>',svg)]
    check('energy-diagram', levels[0]-levels[1])
    # Occupancies must sum to Z, satisfy orbital capacities, and fill lower levels first.
    config=cards['nitrogen-config']['answer']
    occupancy=[int(n.translate(str.maketrans('⁰¹²³⁴⁵⁶⁷⁸⁹','0123456789'))) for n in re.findall(r'[sp]([⁰¹²³⁴⁵⁶⁷⁸⁹]+)',config)]
    z=int(re.search(r'Z = (\d+)',cards['nitrogen-config']['question'])[1])
    assert sum(occupancy)==z and occupancy[:2]==[2,2]
    p_orbitals=3
    assert occupancy[2]<=2*p_orbitals
    check('p-capacity',2*p_orbitals)
    check('nitrogen-unpaired',min(occupancy[2],2*p_orbitals-occupancy[2]))
    check('nitrogen-valence',sum(occupancy[1:]))
print('Atomic Theory: isotope arithmetic, ion charges, weighted masses, ratios, diagram energy, and electron occupancies pass in both languages.')
