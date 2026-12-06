"""Independent enumeration and exact checks for the discrete mathematics exercises."""
import json
import re
import itertools as it
from fractions import Fraction
from collections import deque
from pathlib import Path
import xml.etree.ElementTree as ET

TOPIC = 'formal-sciences/mathematics/discrete-mathematics'


def graph_from_svg(path):
    """Read drawn edges and labeled vertices, so checks cover the actual diagram."""
    ns = {'s': 'http://www.w3.org/2000/svg'}
    root = ET.parse(path).getroot()
    group = root.find('s:g', ns)
    labels = {(float(t.attrib['x']), float(t.attrib['y'])-8): t.text
              for t in group.findall('s:text', ns)}
    vertices = {(float(c.attrib['cx']), float(c.attrib['cy'])) for c in group.findall('s:circle', ns)}
    adjacency = {labels[v]: set() for v in vertices}
    for edge in group.findall('s:path', ns):
        match = re.fullmatch(r'M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)', edge.attrib['d'])
        assert match, edge.attrib['d']
        x, y, xx, yy = map(float, match.groups())
        a, b = labels[x, y], labels[xx, yy]
        adjacency[a].add(b)
        adjacency[b].add(a)
    return adjacency


def paths(graph, source, target):
    queue = deque([[source]])
    found = []
    while queue:
        path = queue.popleft()
        if path[-1] == target:
            found.append(path)
        else:
            for neighbor in graph[path[-1]] - set(path):
                queue.append(path + [neighbor])
    return found


for locale in ['en', 'es']:
    topic = next(e for e in json.loads(Path(f'_data/knowledge_catalog/{locale}.json').read_text())['entries'] if e['id'] == TOPIC)
    cards = {c['id']: c for c in topic['chunks']}
    recurrence = [2]
    for _ in range(3):
        recurrence.append(recurrence[-1]+3)
    fibonacci = [0, 1]
    while len(fibonacci) <= 6:
        fibonacci.append(sum(fibonacci[-2:]))
    expected = {
        'set-repetition': len({4, 4, 7}),
        'empty-singleton': len({frozenset()}),
        'composition-example': (lambda x: 3*x)((lambda x: x+2)(4)),
        'sum-example': len({('tea', i) for i in range(4)} | {('coffee', i) for i in range(3)}),
        'product-example': len(list(it.product(range(4), range(3)))),
        'repetition-allowed': len(list(it.product('ABCD', repeat=3))),
        'complement-example': sum('1' in sequence for sequence in it.product('01', repeat=4)),
        'overlap-example': len(set(range(14)) | set(range(9, 20))),
        'officer-example': len(list(it.permutations(range(6), 2))),
        'committee-example': len(list(it.combinations(range(7), 3))),
        'probability-example': Fraction(sum(n % 2 == 0 for n in range(1, 7)), 6),
        'explicit-example': 4*3+1,
        'recurrence-example': recurrence[3],
        'fibonacci': fibonacci[6],
        'edge-count': sum([1, 2, 2, 3])//2,
        'tree-example': 9-1,
        'mod-example': 29 % 6,
        'negative-mod': -2 % 5,
        'mod-addition': (8+11) % 5,
    }
    triangle = [(0, 1), (1, 2), (0, 2)]
    expected['triangle-colors'] = next(k for k in range(1, 4) if any(
        all(colors[a] != colors[b] for a, b in triangle) for colors in it.product(range(k), repeat=3)))
    graph = graph_from_svg('.' + cards['degree-diagram']['image'])
    expected['degree-diagram'] = len(graph['C'])
    for id, result in expected.items():
        assert cards[id]['answer'].startswith(str(result)+'.'), (locale, id, result)
    for id, result in {
        'intersection-example': {1, 4, 6} & {4, 6, 9},
        'difference-example': {1, 4, 6} - {4, 6, 9},
        'function-example': {2*x for x in [1, 2, 3]},
    }.items():
        written = cards[id]['answer'].split('}')[0].lstrip('{')
        assert {int(n.strip()) for n in written.split(',')} == result, (locale, id)
    tree = graph_from_svg('.' + cards['tree-diagram']['image'])
    routes = paths(tree, 'D', 'C')
    assert len(routes) == 1
    assert cards['tree-diagram']['answer'].startswith(' → '.join(routes[0])+'.')
    assert sum(map(len, tree.values()))//2 == len(tree)-1
    # Check the illustrative inductive algebra at several indices; this is not a proof of the general theorem.
    for k in range(1, 31):
        assert Fraction(k*(k+1), 2) + k+1 == Fraction((k+1)*(k+2), 2)
    # Equality really can be both symmetric and antisymmetric.
    for a, b in it.product(range(4), repeat=2):
        assert (a == b) == (b == a)
        if a == b and b == a:
            assert a == b
print(f'Discrete mathematics: {len(expected)} numerical answers, 3 set answers, SVG graph properties and unique tree path pass per language.')
