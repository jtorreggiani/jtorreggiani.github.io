from knowledge_catalog import load_catalog
"""Recompute the authored exercises from their stated inputs in both languages."""
import json
import re
from fractions import Fraction
from pathlib import Path

TOPIC = 'applied-sciences/artificial-intelligence/machine-learning-foundations'

def numbers(text):
    # Normalize Spanish decimal commas; superscript ² is notation, not an input.
    text = re.sub(r'(?<=[0-9]),(?=[0-9])', '.', text)
    return [Fraction(x) for x in re.findall(r'(?<![\w])[0-9]+(?:\.[0-9]+)?', text)]

for locale in ('en', 'es'):
    data = load_catalog(locale)
    cards = next(t['chunks'] for t in data['entries'] if t['id'] == TOPIC)
    by_id = {c['id']: c for c in cards}
    def check(ident, calculate):
        card = by_id[ident]
        expected = calculate(numbers(card['question']))
        actual = numbers(card['answer'])[0]
        assert actual == expected, (locale, ident, actual, expected)
    check('linear-example', lambda n: n[0] * n[2] + n[1])
    check('loss-example', lambda n: sum((pred-real)**2 for pred,real in zip(n[:2],n[2:])) / 2)
    check('update-example', lambda n: n[0] - n[1] * n[2])
    check('batch-example', lambda n: n[0] / n[1])
    check('scaling-example', lambda n: (n[0] - n[1]) / n[2])
    check('accuracy-example', lambda n: n[0] / n[1])
    check('precision-example', lambda n: n[1] / n[0])
    check('recall-example', lambda n: n[0] / n[1])
    n = numbers(by_id['accuracy-trap']['question'])
    assert (n[1] - n[0]) / n[1] == n[2] / 100
    assert numbers(by_id['calibration-example']['question'])[0] == numbers(by_id['calibration-example']['answer'])[0] / 100
    categories = re.search(r'\[([^]]+)\]', by_id['one-hot-example']['question'])[1].split(', ')
    target = 'green' if locale == 'en' else 'verde'
    encoded = [int(c == target) for c in categories]
    assert encoded == json.loads(by_id['one-hot-example']['answer'].rstrip('.'))
    labels = re.search(r'\[([^]]+)\]', by_id['neighbor-example']['question'])[1].split(', ')
    winner = max(set(labels), key=labels.count)
    assert by_id['neighbor-example']['answer'].lower().startswith(winner)
    threshold, score = numbers(by_id['threshold-example']['question'])
    assert score < threshold
    assert ('negative' if locale == 'en' else 'negativa') in by_id['threshold-example']['answer']
    print(f'{locale}: 13 independent numerical, encoding, voting, and threshold checks pass.')
