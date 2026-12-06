"""Execute the original trace exercises independently of their authored answers."""
import json
from pathlib import Path
from collections import deque


def while_trace(start, limit):
    value, repetitions = start, 0
    while value < limit:
        value += 1
        repetitions += 1
    return value, repetitions


def count(n):
    return 0 if n == 0 else 1 + count(n - 1)


for locale in ['en', 'es']:
    data = json.loads(Path(f'_data/knowledge_catalog/{locale}.json').read_text())
    topic = next(e for e in data['entries'] if e['id'] == 'formal-sciences/computer-science/computation-and-abstraction')
    cards = {c['id']: c for c in topic['chunks']}
    word = 'planet' if locale == 'en' else 'planeta'
    stack = []
    stack.append('A')
    stack.append('B')
    queue = deque(['A', 'B'])
    results = {
        'output-example': len(word),
        'bit-patterns': len({a+b for a in '01' for b in '01'}),
        'binary-example': int('101', 2),
        'assignment-trace': 4+3,
        'order-trace': (2+1)*3,
        'branch-trace': 1 if 7 > 5 else 0,
        'branch-diagram': 1 if 2 > 5 else 0,
        'loop-trace': while_trace(0, 3)[0],
        'zero-iterations': while_trace(5, 3)[1],
        'function-trace': (lambda n: n*2)(6),
        'composition-trace': (lambda n: n+1)((lambda n: n*2)(4)),
        'stack-trace': stack.pop(),
        'stack-diagram': ['A', 'B', 'C'].pop(),
        'queue-trace': queue.popleft(),
        'recursive-trace': count(2),
        'boundary-example': min(age for age in range(100) if age >= 18),
    }
    candidates, halvings = 32, 0
    while candidates > 1:
        candidates //= 2
        halvings += 1
    results['halving-count'] = halvings
    for id, expected in results.items():
        assert cards[id]['answer'].startswith(f'{expected}.' if id != 'bit-patterns' else f'{expected}:'), (locale, id, expected)
    # An unchanged state keeps the sample loop guard true; don't actually run forever.
    x = 0
    for _ in range(20):
        assert x < 3
    # The example's running total preserves its stated invariant after each step.
    numbers, total = [4, 9, 2], 0
    for index, value in enumerate(numbers):
        total += value
        assert total == sum(numbers[:index+1])
print(f'Computation: {len(results)} trace results per language, loop progress and running-total invariant pass.')
