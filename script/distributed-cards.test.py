"""Independently recompute the original distributed-systems examples in both languages."""
import json
import re
from pathlib import Path
from xml.etree import ElementTree as ET

TOPIC = 'applied-sciences/engineering/software-engineering/distributed-systems'
SVG_TEXT = './/{http://www.w3.org/2000/svg}text'


def normalise(text, locale):
    """Remove each locale's digit grouping and use a dot for decimals."""
    if locale == 'es':
        text = re.sub(r'(?<=\d)[   ](?=\d)', '', text)
        text = re.sub(r'(?<=\d),(?=\d)', '.', text)
    else:
        text = re.sub(r'(?<=\d),(?=\d)', '', text)
    return text


for locale in ('en', 'es'):
    catalog = json.loads(Path(f'_data/knowledge_catalog/{locale}.json').read_text(encoding='utf-8'))
    topic = next(e for e in catalog['entries'] if e['id'] == TOPIC)
    cards = {c['id']: c for c in topic['chunks']}

    def field(id, key):
        return normalise(cards[id][key], locale)

    def numbers(id, key='question'):
        return [float(n) for n in re.findall(r'\d+(?:\.\d+)?', field(id, key))]

    def word(id, english, spanish):
        return (spanish if locale == 'es' else english) in field(id, 'question')

    def answer_has(id, expected):
        text = field(id, 'answer')
        pattern = rf'(?<![\d.]){re.escape(str(expected))}(?![\d.])'
        assert re.search(pattern, text), (locale, id, expected, text)

    # Propagation floor: distance divided by the quoted speed of light in fibre.
    speed, distance = numbers('propagation-floor')
    assert (speed, distance) == (200000.0, 6000.0), (locale, speed, distance)
    answer_has('propagation-floor', round(distance / speed * 1000))

    # Percentiles: the slowest ten of a thousand requests sit above the 99th.
    total, slowest = numbers('percentile-example')[:2]
    answer_has('percentile-example', round((total - slowest) / total * 100))

    # Availability of a serial chain and of a redundant group.
    assert word('availability-serial', 'four', 'cuatro')
    services, percent = 4, numbers('availability-serial')[0]
    answer_has('availability-serial', round((percent / 100) ** services * 100, 1))
    assert word('availability-parallel', 'Three', 'Tres')
    replicas, failure_percent = 3, numbers('availability-parallel')[0]
    group_failure = (failure_percent / 100) ** replicas
    assert round(group_failure, 12) == 1e-6, (locale, group_failure)
    answer_has('availability-parallel', round((1 - group_failure) * 100, 4))

    # Byzantine replica count: 3f + 1.
    assert word('threshold-example', 'two nodes', 'dos nodos')
    faulty = 2
    assert 3 * faulty + 1 == 7
    assert field('threshold-example', 'answer').startswith(('Seven', 'Siete'))

    # Lamport clock receive rule: max(local, message) + 1.
    stamped, local = numbers('lamport-example')
    answer_has('lamport-example', int(max(stamped, local) + 1))

    # Quorum overlap: the smallest R with R + W > N.
    n, w = numbers('quorum-example')
    smallest_r = int(n - w) + 1
    assert smallest_r == 3
    answer_has('quorum-example', smallest_r)

    # Exponential backoff: the fourth retry waits base times two cubed.
    assert word('backoff-example', 'fourth retry', 'cuarto reintento')
    base, retry_index = numbers('backoff-example')[0], 4
    answer_has('backoff-example', int(base * 2 ** (retry_index - 1)))

    # Retry amplification across stacked layers.
    assert word('retry-amplification', 'three stacked layers', 'tres capas apiladas')
    assert word('retry-amplification', 'three times', 'tres veces')
    layers, attempts = 3, 3
    assert layers ** attempts == 27
    assert '3 × 3 × 3' in field('retry-amplification', 'answer')
    assert field('retry-amplification', 'answer').startswith(('Twenty-seven', 'Veintisiete'))

    # Rate limiting rejects the excess over the configured allowance.
    allowed, sent = numbers('rate-limit-example')
    answer_has('rate-limit-example', int(sent - allowed))

    # Error budget: the permitted downtime of a 99.9% objective over 30 days.
    objective, days = numbers('error-budget-example')
    minutes = days * 24 * 60 * (100 - objective) / 100
    answer_has('error-budget-example', round(minutes))

    # Diagram answers are checked against the diagram's own labels.
    prefix = Path('img/es/knowledge' if locale == 'es' else 'img/knowledge')

    def labels(name):
        root = ET.parse(prefix / f'ds-{name}.svg').getroot()
        return [normalise(''.join(e.itertext()), locale) for e in root.findall(SVG_TEXT)]

    quorum = labels('quorum-diagram')
    replica_total = int(re.search(r'N = (\d+)', ' '.join(quorum)).group(1))
    write_set = {int(d) for d in re.findall(r'\d', next(s for s in quorum if s.startswith('W =')))}
    read_set = {int(d) for d in re.findall(r'\d', next(s for s in quorum if s.startswith('R =')))}
    assert write_set | read_set == set(range(1, replica_total + 1))
    overlap = write_set & read_set
    assert len(overlap) == len(write_set) + len(read_set) - replica_total
    answer_has('quorum-diagram', len(overlap))
    answer_has('quorum-diagram', overlap.pop())

    partition = labels('partition-diagram')
    sides = [int(re.match(r'(\d+) ', s).group(1)) for s in partition if re.match(r'\d+ (of|de) \d+$', s)]
    cluster = {int(s.split()[-1]) for s in partition if re.match(r'\d+ (of|de) \d+$', s)}
    assert sides == [3, 2] and cluster == {sum(sides)}
    majority = [side for side in sides if side * 2 > sum(sides)]
    assert majority == [3]
    spelled = {3: ('three', 'tres'), 2: ('two', 'dos')}[majority[0]]
    assert spelled[locale == 'es'] in field('partition-diagram', 'answer').lower()
    assert len({'A', 'B', 'C'} & set(partition)) == 3

    fanout = labels('fanout-diagram')
    backends = int(re.search(r'(\d+) ', next(s for s in fanout if re.match(r'\d+ \w+$', s))).group(1))
    slow_in, out_of, threshold = (int(n) for n in re.findall(r'\d+', next(s for s in fanout if '100 ms' in s)))
    assert (backends, slow_in, out_of, threshold) == (10, 1, 100, 100)
    slow_request = 1 - (1 - slow_in / out_of) ** backends
    answer_has('fanout-diagram', round(slow_request * 100, 1))

    # Happens-before: rebuild the diagram's order and confirm a1 and b1 are concurrent.
    events = [s for s in labels('happens-before-diagram') if re.fullmatch(r'[ab]\d', s)]
    assert events == ['a1', 'a2', 'a3', 'b1', 'b2', 'b3']
    edges = [('a1', 'a2'), ('a2', 'a3'), ('b1', 'b2'), ('b2', 'b3'), ('a2', 'b2')]
    assert 'a2' in field('happens-before-diagram', 'alt') and 'b2' in field('happens-before-diagram', 'alt')

    def precedes(start, target, seen=None):
        seen = seen or set()
        for source, sink in edges:
            if source == start and sink not in seen:
                if sink == target or precedes(sink, target, seen | {sink}):
                    return True
        return False

    assert not precedes('a1', 'b1') and not precedes('b1', 'a1')
    assert field('happens-before-diagram', 'answer').startswith(('No.',))
    # The follow-up card claims a1 and a2 precede b3; check both directions.
    assert precedes('a1', 'b3') and precedes('a2', 'b3') and not precedes('a3', 'b3')

print('Distributed systems: latency, availability, quorum, backoff, budget, fan-out, and ordering examples pass in both languages.')
