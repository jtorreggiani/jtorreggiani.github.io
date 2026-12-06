from knowledge_catalog import load_catalog
"""Recompute authored exercises from their inputs with independent operations."""
import json
from collections import deque
from pathlib import Path
import re
import xml.etree.ElementTree as ET

for locale in ('en', 'es'):
    catalog = load_catalog(locale)
    cards = {c['id']: c for c in next(t for t in catalog['entries'] if t['id'] == 'formal-sciences/computer-science/data-structures')['chunks']}
    def number(id, result):
        answer = cards[id]['answer'].replace(',', '.')
        assert float(re.match(r'\d+(?:\.\d+)?', answer)[0]) == result, (locale, id, answer, result)
    number('index-example', [6, 9, 4, 9][2])
    number('set-example', len(set([5, 2, 5])))
    mapping = {'room': 4}; mapping['room'] = 7
    number('map-update', mapping['room'])
    n, steps = 32, 0
    while n > 1:
        n //= 2; steps += 1
    number('log-example', steps)
    number('array-address', list(range(200, 220, 4))[3])
    values = [8, 3, 7, 2]; original = values.copy(); values.insert(1, 99)
    number('shift-example', sum(values.index(v) != i for i, v in enumerate(original)))
    stack = []; stack.append(4); stack.append(9); stack.pop(); stack.append(2)
    number('stack-trace', stack.pop())
    queue = deque(); queue.append(4); queue.append(9); queue.popleft(); queue.append(2)
    number('queue-trace', queue.popleft())
    assert 12 % 5 == 27 % 5
    number('hash-example', 12 % 5)
    number('load-example', 6 / 8)
    number('matrix-example', len([(a,b) for a in range(7) for b in range(7)]))
    # Build complete-tree parent relationships independently of the child-index formula.
    parents = [None] + [i for i in range(5) for _ in range(2)]
    children = [i for i, p in enumerate(parents[:10]) if p == 3]
    assert [int(x) for x in re.findall(r'\d+', cards['heap-child-example']['answer'])] == children
    folder = 'img/es/knowledge' if locale == 'es' else 'img/knowledge'
    ns = {'s': 'http://www.w3.org/2000/svg'}
    diagram = ET.parse(f'{folder}/data-structures-array-diagram.svg')
    labels = [e.text for e in diagram.findall('.//s:text', ns)]
    depicted_values = [int(x) for x in labels[2:-1:2]]
    assert depicted_values == [5, 8, 2, 11, 6]
    number('array-diagram', depicted_values[3])
    tree = {8: (3, 12), 3: (None, None), 12: (10, 15), 10: (None, None), 15: (None, None)}
    trace, current, target = [], 8, 10
    while current is not None:
        trace.append(current)
        if current == target: break
        current = tree[current][target > current]
    number('tree-diagram', trace[1])
    tree_svg = ET.parse(f'{folder}/data-structures-tree-diagram.svg')
    assert {int(e.text) for e in tree_svg.findall('.//s:text', ns) if e.text.isdigit()} == set(tree)
print('Data Structures: bilingual operation traces, arithmetic, indices, hashing, and diagram examples pass.')
