"""Check the authored propositional-logic exercises independently by valuation."""
import itertools
import json
import re
from pathlib import Path

REF = 'formal-sciences/logic/propositional-logic'

def evaluate(formula, valuation):
    tokens = re.findall(r'[PQR]|[¬∧∨→↔()]', formula)
    assert ''.join(tokens) == re.sub(r'\s+', '', formula), formula
    pos = 0
    def atom():
        nonlocal pos
        token = tokens[pos]; pos += 1
        if token == '¬': return not atom()
        if token == '(':
            value = expr(0)
            assert tokens[pos] == ')'; pos += 1
            return value
        return valuation[token]
    precedence = {'↔': 1, '→': 2, '∨': 3, '∧': 4}
    def expr(minimum):
        nonlocal pos
        value = atom()
        while pos < len(tokens) and precedence.get(tokens[pos], -1) >= minimum:
            op = tokens[pos]; pos += 1
            rhs = expr(precedence[op] + (0 if op == '→' else 1))
            value = {'∧': lambda: value and rhs, '∨': lambda: value or rhs,
                     '→': lambda: not value or rhs, '↔': lambda: value == rhs}[op]()
        return value
    result = expr(0)
    assert pos == len(tokens)
    return result

originals = {
    'conditional-equivalence': 'P → Q', 'negated-conditional': '¬(P → Q)',
    'biconditional-equivalence': 'P ↔ Q', 'contrapositive': 'P → Q',
    'de-morgan-and': '¬(P ∧ Q)', 'de-morgan-or': '¬(P ∨ Q)',
    'double-negation': '¬¬P', 'distribute-and': 'P ∧ (Q ∨ R)',
    'distribute-or': 'P ∨ (Q ∧ R)', 'absorption': 'P ∧ (P ∨ Q)',
    'convert-cnf': 'P → (Q ∧ R)'
}
valuations = [dict(zip('PQR', values)) for values in itertools.product([False, True], repeat=3)]
source_text = Path('_data/knowledge_sources.yml').read_text()
sources = json.loads(source_text[source_text.index('{'):])
ids_by_locale = []
for locale in ['en', 'es']:
    entries = json.loads(Path(f'_data/knowledge_catalog/{locale}.json').read_text())['entries']
    cards = next(e for e in entries if e['id'] == REF)['chunks']
    by_id = {c['id']: c for c in cards}
    assert len(by_id) == len(cards) == 94
    ids_by_locale.append([(c['id'], c['type'], c['source_ids']) for c in cards])
    for card in cards:
        assert card['question'].endswith('?'), card['id']
        assert card['answer'].strip() and card['source_ids']
        assert all(source in sources for source in card['source_ids'])
        if card['type'] == 'image':
            assert Path(card['image'].lstrip('/')).is_file()
            assert card['alt']
    for id, original in originals.items():
        answer_formula = by_id[id]['answer'].split('.')[0]
        for valuation in valuations:
            assert evaluate(original, valuation) == evaluate(answer_formula, valuation), (locale, id, valuation)
    # Independently check application answers and the two invalid inference patterns.
    assert not evaluate('(P ∧ ¬Q) → R', dict(P=True, Q=False, R=False))
    assert by_id['evaluate-compound']['answer'].startswith('F.')
    assert evaluate('¬P ↔ Q', dict(P=False, Q=True))
    assert by_id['evaluate-biconditional']['answer'].startswith('T.')
    counterexample = dict(P=False, Q=True)
    assert evaluate('P → Q', counterexample) and evaluate('Q', counterexample) and not evaluate('P', counterexample)
    assert evaluate('P → Q', counterexample) and evaluate('¬P', counterexample) and not evaluate('¬Q', counterexample)
assert ids_by_locale[0] == ids_by_locale[1]
print('94 bilingual cards: sources, prompts, image assets, 11 equivalences across all valuations, and counterexamples verified.')
