"""Recompute the topic's original examples and check diagram structure."""
import json
import re
from fractions import Fraction
from pathlib import Path
from xml.etree import ElementTree as ET

TOPIC = 'applied-sciences/artificial-intelligence/what-ai-is'
for locale in ('en', 'es'):
    topic = next(e for e in json.loads(Path(f'_data/knowledge_catalog/{locale}.json').read_text())['entries'] if e['id'] == TOPIC)
    cards = {c['id']: c for c in topic['chunks']}
    # Extract inputs from the authored exercise, then compute the result independently.
    predicted, actual = map(int, re.findall(r'\d+', cards['error-example']['question']))
    assert int(re.search(r'\d+', cards['error-example']['answer'])[0]) == abs(predicted - actual)
    correct, total = map(int, re.findall(r'\d+', cards['accuracy-example']['question']))
    accuracy = Fraction(correct, total) * 100
    assert Fraction(re.search(r'\d+', cards['accuracy-example']['answer'])[0]) == accuracy
    total, on_time, claimed_accuracy = map(int, re.findall(r'\d+', cards['accuracy-trap']['question']))
    actual_late = [False] * on_time + [True] * (total - on_time)
    predicted_late = [False] * total
    measured = Fraction(sum(a == p for a, p in zip(actual_late, predicted_late)), total) * 100
    false_negatives = sum(a and not p for a, p in zip(actual_late, predicted_late))
    assert measured == claimed_accuracy
    assert false_negatives == total - on_time == 5
    assert ('five' if locale == 'en' else 'cinco') in cards['accuracy-trap']['answer']
    # Apply the stated implication to parcel A; no reverse implication is assumed.
    facts = {('fragile', 'A')}
    careful = {parcel for property_name, parcel in facts if property_name == 'fragile'}
    assert careful == {'A'}
    assert 'A' in cards['rule-example']['answer']
    assert ('carefully' if locale == 'en' else 'cuidado') in cards['rule-example']['answer']
    # Verify that the actual diagram geometry encodes nested sets, rather than
    # relying on a matching answer string or on a visual filename.
    prefix = 'img/es/knowledge' if locale == 'es' else 'img/knowledge'
    root = ET.parse(f'{prefix}/ai-core-family.svg').getroot()
    ns = {'s': 'http://www.w3.org/2000/svg'}
    rectangles = root.findall('s:rect', ns)
    assert len(rectangles) == 3
    def bounds(rect):
        x, y, w, h = (float(rect.attrib[k]) for k in ('x', 'y', 'width', 'height'))
        return x, y, x+w, y+h
    for outer, inner in zip(rectangles, rectangles[1:]):
        x1, y1, x2, y2 = bounds(outer)
        a1, b1, a2, b2 = bounds(inner)
        assert x1 < a1 < a2 < x2 and y1 < b1 < b2 < y2
    training = ET.parse(f'{prefix}/ai-core-training.svg').getroot()
    assert len(training.findall('s:path', ns)) == 4, 'Two transitions in each stage'
print('What AI Is: error, accuracy, missed-delay, rule, and diagram checks pass in both languages.')
