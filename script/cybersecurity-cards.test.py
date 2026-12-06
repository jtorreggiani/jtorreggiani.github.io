"""Independently execute the original cybersecurity examples in both languages."""
import json
import re
import sqlite3
from datetime import datetime
from pathlib import Path
from xml.etree import ElementTree as ET

TOPIC = 'formal-sciences/computer-science/cybersecurity'
for locale in ('en', 'es'):
    catalog = json.loads(Path(f'_data/knowledge_catalog/{locale}.json').read_text())
    cards = {c['id']: c for c in next(e for e in catalog['entries'] if e['id'] == TOPIC)['chunks']}

    # Bind an apostrophe-containing value; ensure it matches exactly one row.
    db = sqlite3.connect(':memory:')
    db.execute('CREATE TABLE users (name TEXT)')
    db.executemany('INSERT INTO users VALUES (?)', [("O'Neil",), ('Ana',), ('Luis',)])
    question = cards['parameter-example']['question']
    assert 'SELECT name FROM users WHERE name = ?' in question and "O'Neil" in question
    assert db.execute('SELECT name FROM users WHERE name = ?', ("O'Neil",)).fetchall() == [("O'Neil",)]
    assert db.execute('SELECT name FROM users WHERE name = ?', ("' OR 1=1 --",)).fetchall() == []
    assert "O'Neil" in cards['parameter-example']['answer']
    db.close()

    def number_in_answer(id, expected):
        assert re.search(rf'(?<!\d){expected}(?!\d)', cards[id]['answer']), (locale, id, expected)

    limit, requests = map(int, re.findall(r'\d+', cards['rate-example']['question']))
    accepted = [request for request in range(requests) if request < limit]
    number_in_answer('rate-example', requests - len(accepted))
    total, correct = map(int, re.findall(r'\d+', cards['precision-example']['question']))
    number_in_answer('precision-example', correct * 100 // total)

    for id in ('rpo-example', 'rto-example'):
        question = cards[id]['question']
        times = re.findall(r'\d\d:\d\d', question)
        start, end = [datetime.strptime(t, '%H:%M') for t in times]
        elapsed = int((end-start).total_seconds() / 60)
        target = int(re.findall(r'\d+', re.sub(r'\d\d:\d\d', '', question))[0])
        assert elapsed > target
        assert cards[id]['answer'].startswith('No.')
        number_in_answer(id, elapsed)

    # Check the diagram's actual authored values, not a duplicated answer fixture.
    prefix = Path('img/es/knowledge' if locale == 'es' else 'img/knowledge')
    def labels(id):
        root = ET.parse(prefix / f'cyber-{id}.svg').getroot()
        return [''.join(e.itertext()) for e in root.findall('.//{http://www.w3.org/2000/svg}text')]
    matrix = [int(s) for s in labels('alerts-diagram') if s.isdigit()]
    true_positive, false_positive, false_negative, true_negative = matrix
    assert sum(matrix) == 1000
    number_in_answer('alerts-diagram', true_positive * 100 // (true_positive+false_positive))
    times = [datetime.strptime(s, '%H:%M') for s in labels('recovery-diagram') if re.fullmatch(r'\d\d:\d\d', s)]
    number_in_answer('recovery-diagram', int((times[1]-times[0]).total_seconds()/60))

    allowed_port, requested_port = map(int, re.findall(r'\d+', cards['firewall-example']['question']))
    assert requested_port not in {allowed_port}
    assert cards['firewall-example']['answer'].startswith('No.')
    owners = {'D1': 'Ana'}
    assert 'Luis' in cards['access-example']['question'] and owners.get('D1') != 'Luis'
    assert cards['access-example']['answer'].startswith(('Deny', 'Denegar'))

print('Cybersecurity: SQL binding, access policy, rate limiting, precision, and recovery examples pass in both languages.')
