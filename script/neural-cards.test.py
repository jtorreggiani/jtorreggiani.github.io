from knowledge_catalog import load_catalog
"""Independently recompute neural-card examples, including a finite-difference gradient."""
import json
import math
import re
from pathlib import Path
import xml.etree.ElementTree as ET

for locale in ('en', 'es'):
    catalog = load_catalog(locale)
    topic = next(t for t in catalog['entries'] if t['id'].endswith('/neural-networks-and-deep-learning'))
    cards = {c['id']: c for c in topic['chunks']}
    def number(id, result, tol=1e-8):
        answer = cards[id]['answer'].replace(',', '.').replace('−', '-')
        match = re.match(r'-?\d+(?:\.\d+)?', answer)
        assert match, (id, answer)
        assert math.isclose(float(match[0]), result, abs_tol=tol), (locale, id, answer, result)
    dot = lambda a,b: sum(x*y for x,y in zip(a,b))
    relu = lambda x: max(0,x)
    number('dot-example', dot([2,-1], [3,4]))
    number('affine-example', dot([2,-1], [3,4]) + 1)
    number('relu-example', relu(-3))
    parameters = [(output, input) for output in range(4) for input in range(3)] + [('bias', output) for output in range(4)]
    number('count-example', len(parameters))
    number('forward-example', 3*relu(2*2-1)+2)
    number('sigmoid-example', 1 / (1+math.exp(0)))
    logits = [0,0]; exponentials = [math.exp(x) for x in logits]
    probabilities = [x / sum(exponentials) for x in exponentials]
    answer = cards['softmax-example']['answer'].replace(',', '.')
    assert [float(x) for x in re.findall(r'0\.\d+', answer)] == probabilities
    number('squared-example', (5-2)**2)
    number('mean-example', sum((p-y)**2 for p,y in zip([1,5],[3,2])) / 2)
    number('cross-entropy-order', min([0.2,0.8], key=lambda p:-math.log(p)))
    number('update-example', 2-0.1*3)
    # Numerical differentiation checks the result without repeating the symbolic chain rule.
    eps = 1e-5
    loss = lambda w: (w*2-3)**2
    gradient = (loss(1+eps)-loss(1-eps))/(2*eps)
    number('weight-gradient', gradient)
    composed = lambda x: 4*(3*x)
    number('chain-example', (composed(1+eps)-composed(1-eps))/(2*eps))
    number('relu-gradient', (relu(2+eps)-relu(2-eps))/(2*eps))
    number('relu-negative-gradient', (relu(-2+eps)-relu(-2-eps))/(2*eps))
    number('steps-example', len([list(range(120))[i:i+20] for i in range(0,120,20)]))
    number('l2-example', 0.1*dot([2,-1],[2,-1]))
    inputs, kernel = [1,3,2], [2,-1]
    outputs = [dot(inputs[i:i+len(kernel)], kernel) for i in range(len(inputs)-len(kernel)+1)]
    number('convolution-example', outputs[0])
    windows = [list(range(5))[i:i+3] for i in range(5) if len(list(range(5))[i:i+3]) == 3]
    number('convolution-size', len(windows))
    number('max-pool', max([1,7,3,2]))
    number('attention-example', dot([0.25,0.75],[2,6]))
    shape = [[0]*3 for _ in range(8)]
    assert [int(x) for x in re.findall(r'\d+',cards['shape-example']['answer'])] == [len(shape),len(shape[0])]
    # Check the pictured data agree with the independently recomputed problems.
    folder = Path('img/es/knowledge' if locale == 'es' else 'img/knowledge')
    for id in ('forward-example','chain-example','convolution-example'):
        svg = ET.parse(folder/f'neural-{id}.svg')
        assert svg.getroot().get('width') == '480'
        assert svg.getroot().get('viewBox')
        text = ' '.join(svg.getroot().itertext())
        required = {'forward-example':['x = 2','h = ReLU(2x − 1)','y = 3h + 2'], 'chain-example':['du/dx = 3','dy/du = 4'], 'convolution-example':['1','3','2','−1']}[id]
        assert all(value in text for value in required), id
print('Neural Networks: bilingual forward passes, losses, finite-difference gradients, convolution, attention, shapes, and diagrams pass.')
