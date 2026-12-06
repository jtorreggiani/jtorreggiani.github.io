#!/usr/bin/env python3
"""Independent checks for the Linear Algebra cards.

Every numeric claim is recomputed here from the card's own stated inputs with
plain Python arithmetic, not compared against a copy of the authored answer.
Run from the repository root: python3 script/linear-algebra-cards.test.py
"""
import json
import re
from fractions import Fraction
from itertools import product

TOPIC = "formal-sciences/mathematics/linear-algebra"
FAILURES = []


def load(lang):
    with open(f"_data/knowledge_catalog/{lang}.json", encoding="utf-8") as handle:
        catalog = json.load(handle)
    for entry in catalog["entries"]:
        if entry["id"] == TOPIC:
            return entry
    raise SystemExit(f"topic missing from {lang} catalog")


EN = load("en")
ES = load("es")
CARDS = {chunk["id"]: chunk for chunk in EN["chunks"]}
ES_CARDS = {chunk["id"]: chunk for chunk in ES["chunks"]}


def check(name, condition, detail=""):
    if condition:
        return
    FAILURES.append(f"{name}: {detail}" if detail else name)


def answer(cid):
    check(f"{cid} exists", cid in CARDS)
    return CARDS.get(cid, {}).get("answer", "")


def contains(cid, *needles):
    text = answer(cid)
    for needle in needles:
        check(f"{cid} states {needle!r}", needle in text, f"answer was {text!r}")


# --------------------------------------------------------------- linear algebra helpers
def mv(matrix, vector):
    return [sum(row[i] * vector[i] for i in range(len(vector))) for row in matrix]


def mm(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(len(b))) for j in range(len(b[0]))]
            for i in range(len(a))]


def det2(m):
    return m[0][0] * m[1][1] - m[0][1] * m[1][0]


def det3(m):
    return (m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
            - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
            + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]))


def dot(u, v):
    return sum(a * b for a, b in zip(u, v))


def solve2(a, b):
    """Exact 2x2 solve by Cramer's rule."""
    d = Fraction(det2(a))
    check("solve2 nonsingular", d != 0)
    x = Fraction(b[0] * a[1][1] - a[0][1] * b[1]) / d
    y = Fraction(a[0][0] * b[1] - b[0] * a[1][0]) / d
    return x, y


# --------------------------------------------------------------- arithmetic examples
check("vector sum", [3 + -1, -2 + 5] == [2, 3])
contains("vector-addition-example", "(2, 3)")

check("scalar multiple", [-2 * c for c in (4, -1, 0)] == [-8, 2, 0])
contains("scalar-multiple-example", "(−8, 2, 0)")

combo = [3 * 1 - 2 * 0, 3 * 2 - 2 * 4]
check("linear combination", combo == [3, -2], str(combo))
contains("linear-combination-example", "(3, −2)")

# Diagram 1: w = 2u + v with u = (2, 1), v = (-1, 2), w = (3, 4).
u, v, w = (2, 1), (-1, 2), (3, 4)
found = [(a, b) for a in range(-4, 5) for b in range(-4, 5)
         if (a * u[0] + b * v[0], a * u[1] + b * v[1]) == w]
check("combination diagram has the single weighting 2u + v", found == [(2, 1)], str(found))
contains("combination-diagram", "2u + v")

# Ax with columns (1, 0) and (2, 3) applied to (4, -1).
A = [[1, 2], [0, 3]]
check("matrix-vector product", mv(A, [4, -1]) == [2, -3], str(mv(A, [4, -1])))
contains("matrix-vector-example", "(2, −3)")

# Elimination example: x + y = 5, 2x - y = 1.
sol = solve2([[1, 1], [2, -1]], [5, 1])
check("elimination example", sol == (2, 3), str(sol))
contains("elimination-example", "x = 2", "y = 3")

# Parametric example: x1 + 2x3 = 4, x2 - x3 = 1.
for t in (-3, 0, 2.5, 7):
    x1, x2, x3 = 4 - 2 * t, 1 + t, t
    check("parametric family solves the system",
          abs(x1 + 2 * x3 - 4) < 1e-12 and abs(x2 - x3 - 1) < 1e-12, f"t={t}")
contains("parametric-example", "4 − 2t", "1 + t")

# Rank theorem example: 3x5 matrix of rank 2.
check("rank example", 5 - 2 == 3)
contains("rank-example", "3")
check("rank bound", min(4, 6) == 4)
contains("rank-bound", "4")

# Coordinates of (5, 1) in the basis {(1, 1), (1, -1)}.
coords = solve2([[1, 1], [1, -1]], [5, 1])
check("coordinates example", coords == (3, 2), str(coords))
contains("coordinates-example", "3 and 2")

# Standard matrices of the named plane maps, built from images of e1 and e2.
rotation = [[0, -1], [1, 0]]
check("rotation sends e1 to (0, 1)", mv(rotation, [1, 0]) == [0, 1])
check("rotation sends e2 to (-1, 0)", mv(rotation, [0, 1]) == [-1, 0])
check("rotation turns (1, 0) a quarter turn four times",
      mv(rotation, mv(rotation, mv(rotation, mv(rotation, [1, 0])))) == [1, 0])
contains("rotation-matrix", "(0, 1)", "(−1, 0)")

reflection = [[1, 0], [0, -1]]
check("reflection fixes the x-axis", mv(reflection, [3, 0]) == [3, 0])
check("reflection flips y", mv(reflection, [0, 2]) == [0, -2])
contains("reflection-matrix", "(1, 0)", "(0, −1)")

# Diagram 2: shear matrix read off the image of the unit square.
shear = [[1, 1], [0, 1]]
square = [(0, 0), (1, 0), (1, 1), (0, 1)]
image = [tuple(mv(shear, list(corner))) for corner in square]
check("shear diagram image corners", image == [(0, 0), (1, 0), (2, 1), (1, 1)], str(image))
contains("shear-diagram", "(1, 0)", "(1, 1)")

# Matrix product example.
product_example = mm([[1, 2], [0, 1]], [[3, 0], [-1, 4]])
check("matrix product example", product_example == [[1, 8], [-1, 4]], str(product_example))
contains("matrix-product-example", "(1, 8)", "(−1, 4)")

# Non-commutativity counterexample.
left = mm([[0, 1], [0, 0]], [[0, 0], [1, 0]])
right = mm([[0, 0], [1, 0]], [[0, 1], [0, 0]])
check("AB differs from BA", left == [[1, 0], [0, 0]] and right == [[0, 0], [0, 1]],
      f"AB={left} BA={right}")
contains("matrix-product-noncommutative", "(1, 0)", "(0, 1)")

# 2x2 inverse example.
M = [[2, 1], [5, 3]]
d = det2(M)
inverse = [[M[1][1] / d, -M[0][1] / d], [-M[1][0] / d, M[0][0] / d]]
check("inverse example determinant", d == 1, str(d))
check("inverse example", inverse == [[3, -1], [-5, 2]], str(inverse))
check("inverse example multiplies to I", mm(M, inverse) == [[1, 0], [0, 1]])
contains("inverse-2x2-example", "(3, −1)", "(−5, 2)")

# Determinants.
check("2x2 determinant example", det2([[3, 1], [1, 2]]) == 5)
contains("determinant-2x2-example", "5")
check("3x3 determinant example", det3([[1, 2, 3], [0, 1, 4], [5, 6, 0]]) == 1)
contains("determinant-3x3-example", "1")
check("determinant of an inverse", Fraction(1, 4) == 1 / Fraction(4))
contains("determinant-inverse-value", "1/4")

# Diagram 3: area of the parallelogram spanned by (3, 1) and (1, 2).
area = abs(det2([[3, 1], [1, 2]]))
shoelace = abs(sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in
                   zip([(0, 0), (3, 1), (4, 3), (1, 2)],
                       [(3, 1), (4, 3), (1, 2), (0, 0)]))) / 2
check("area diagram determinant", area == 5, str(area))
check("area diagram shoelace agrees", shoelace == 5, str(shoelace))
contains("area-diagram", "5")

# Eigenvalues and eigenvectors of [[2, 1], [1, 2]].
S = [[2, 1], [1, 2]]
check("eigenvector check", mv(S, [1, 1]) == [3, 3])
contains("eigenvector-check", "(3, 3)", "3")
roots = [lam for lam in range(-5, 6) if det2([[S[0][0] - lam, S[0][1]], [S[1][0], S[1][1] - lam]]) == 0]
check("eigenvalues of the symmetric example", sorted(roots) == [1, 3], str(roots))
contains("eigenvalue-example", "3 and 1")
check("eigenvector for 1", mv(S, [1, -1]) == [1, -1])
contains("eigenvector-example", "(1, −1)")
check("trace equals the eigenvalue sum", S[0][0] + S[1][1] == 1 + 3)
check("determinant equals the eigenvalue product", det2(S) == 1 * 3)

# The shear is not diagonalizable: its only eigenvalue is 1 with a one-dimensional eigenspace.
J = [[1, 1], [0, 1]]
j_roots = {lam for lam in range(-5, 6) if det2([[J[0][0] - lam, J[0][1]], [J[1][0], J[1][1] - lam]]) == 0}
check("shear has the single eigenvalue 1", j_roots == {1}, str(j_roots))
eigen_j = [(a, b) for a, b in product(range(-3, 4), repeat=2)
           if (a, b) != (0, 0) and mv(J, [a, b]) == [a, b]]
check("shear eigenvectors lie on one line",
      all(b == 0 for a, b in eigen_j) and eigen_j, str(eigen_j))
contains("nondiagonalizable-example", "(1, 0)")

# Complex eigenvalues of the quarter-turn rotation: no real root of lambda^2 + 1.
check("rotation has no real eigenvalue",
      not [lam for lam in range(-20, 21) if lam * lam + 1 == 0])
contains("complex-eigenvalues", "λ² + 1")

check("power of a diagonal matrix", 2 ** 5 == 32)
contains("matrix-powers-example", "32")

# Steady state of the stochastic matrix with columns (0.9, 0.1) and (0.2, 0.8).
P = [[Fraction(9, 10), Fraction(2, 10)], [Fraction(1, 10), Fraction(8, 10)]]
check("columns of P sum to 1", all(sum(P[r][c] for r in range(2)) == 1 for c in range(2)))
steady = (Fraction(2, 3), Fraction(1, 3))
check("steady state is fixed", mv(P, list(steady)) == list(steady), str(mv(P, list(steady))))
check("steady state entries sum to 1", sum(steady) == 1)
power = P
for _ in range(60):
    power = mm(power, P)
check("powers converge to the steady state",
      all(abs(float(power[r][c]) - float(steady[r])) < 1e-6 for r in range(2) for c in range(2)),
      str(power))
contains("steady-state-example", "2/3", "1/3")

# Dot products, norms, orthogonality.
check("dot product example", dot((1, 3, -2), (4, 0, 5)) == -6)
contains("dot-product-example", "−6")
check("norm example", (3 ** 2 + 4 ** 2) ** 0.5 == 5.0)
contains("norm-example", "5")
unit = (3 / 5, 4 / 5)
check("unit vector example", unit == (0.6, 0.8) and abs(dot(unit, unit) - 1) < 1e-12)
contains("unit-vector-example", "(0.6, 0.8)")
check("orthogonality example", dot((2, 1), (-1, 2)) == 0)
contains("orthogonal-example", "0")

# Projection example and diagram 4.
def project(b, u):
    weight = Fraction(dot(b, u), dot(u, u))
    return weight, tuple(weight * c for c in u)


weight, proj = project((1, 3), (2, 1))
check("projection example", weight == 1 and proj == (2, 1), f"{weight} {proj}")
check("projection residual is orthogonal", dot((1 - proj[0], 3 - proj[1]), (2, 1)) == 0)
contains("projection-example", "(2, 1)")

weight4, proj4 = project((3, 4), (2, 1))
check("projection diagram foot", weight4 == 2 and proj4 == (4, 2), f"{weight4} {proj4}")
check("projection diagram residual is orthogonal", dot((3 - proj4[0], 4 - proj4[1]), (2, 1)) == 0)
for other in [(2, 1), (6, 3), (0, 0), (8, 4)]:
    check("projection is the closest point of the line",
          dot((3 - other[0], 4 - other[1]), (3 - other[0], 4 - other[1]))
          >= dot((3 - proj4[0], 4 - proj4[1]), (3 - proj4[0], 4 - proj4[1])), str(other))
contains("projection-diagram", "(4, 2)")

# Least squares line through (0, 1), (1, 1), (2, 3).
points = [(0, 1), (1, 1), (2, 3)]
design = [[1, x] for x, _ in points]
target = [y for _, y in points]
ata = [[sum(design[k][i] * design[k][j] for k in range(3)) for j in range(2)] for i in range(2)]
atb = [sum(design[k][i] * target[k] for k in range(3)) for i in range(2)]
check("normal equations", ata == [[3, 3], [3, 5]] and atb == [5, 7], f"{ata} {atb}")
c_hat, m_hat = solve2(ata, atb)
check("least squares fit", (c_hat, m_hat) == (Fraction(2, 3), Fraction(1, 1)),
      f"c={c_hat} m={m_hat}")
best = sum((Fraction(y) - c_hat - m_hat * x) ** 2 for x, y in points)
for dc, dm in [(Fraction(1, 10), 0), (0, Fraction(1, 10)), (Fraction(-1, 5), Fraction(1, 5))]:
    worse = sum((Fraction(y) - (c_hat + dc) - (m_hat + dm) * x) ** 2 for x, y in points)
    check("least squares minimises the squared residuals", worse > best, f"{dc},{dm}")
contains("least-squares-example", "2/3")

# Singular values of a small matrix, from the definition used on the card.
B = [[3, 0], [0, -4]]
BtB = mm([[B[0][0], B[1][0]], [B[0][1], B[1][1]]], B)
eigs = sorted(lam for lam in range(0, 30)
              if det2([[BtB[0][0] - lam, BtB[0][1]], [BtB[1][0], BtB[1][1] - lam]]) == 0)
check("singular values are square roots of eigenvalues of AtA",
      sorted(round(lam ** 0.5, 9) for lam in eigs) == [3.0, 4.0], str(eigs))
contains("singular-values", "AᵀA")

# ------------------------------------------------------------- structure checks
order = [chunk["id"] for chunk in EN["chunks"]]
check("the two languages share card order", order == [c["id"] for c in ES["chunks"]])
check("the two languages share card types",
      [c["type"] for c in EN["chunks"]] == [c["type"] for c in ES["chunks"]])
check("the two languages share sources",
      [c["source_ids"] for c in EN["chunks"]] == [c["source_ids"] for c in ES["chunks"]])
check("the two languages share prerequisites",
      [c["prerequisite_ids"] for c in EN["chunks"]] == [c["prerequisite_ids"] for c in ES["chunks"]])

seen = set()
for chunk in EN["chunks"]:
    for ref in chunk["prerequisite_ids"]:
        check("prerequisites come earlier", ref in seen, f"{chunk['id']} -> {ref}")
    seen.add(chunk["id"])

check("every card cites a source", all(chunk["source_ids"] for chunk in EN["chunks"]))
check("foundation cards exist",
      any(not chunk["prerequisite_ids"] for chunk in EN["chunks"]))

with open("_data/knowledge_sources.yml", encoding="utf-8") as handle:
    raw = handle.read()
registry = json.loads(raw[raw.index("{"):])
used = {ref for chunk in EN["chunks"] for ref in chunk["source_ids"]}
check("sources resolve", used <= set(registry), str(sorted(used - set(registry))))
with open("_data/knowledge_sources_localized/es.json", encoding="utf-8") as handle:
    localized = json.load(handle)
for ref in sorted(used):
    check(f"{ref} has Spanish metadata", ref in localized)
    check(f"{ref} has an access date", bool(registry[ref].get("accessed")))

for chunk in EN["chunks"]:
    if chunk["type"] == "cloze":
        check(f"{chunk['id']} has one blank", chunk["text"].count("{{blank}}") == 1)
        check(f"{chunk['id']} Spanish has one blank",
              ES_CARDS[chunk["id"]]["text"].count("{{blank}}") == 1)
    if chunk["type"] == "image":
        check(f"{chunk['id']} uses an English asset path",
              chunk["image"].startswith("/img/knowledge/"))
        check(f"{chunk['id']} uses a Spanish asset path",
              ES_CARDS[chunk["id"]]["image"].startswith("/img/es/knowledge/"))
        check(f"{chunk['id']} has alt text", len(chunk["alt"]) > 40)

# Spanish cards must be translated, not copied, except where notation is identical.
identical = [chunk["id"] for chunk in EN["chunks"]
             if chunk["question"] == ES_CARDS[chunk["id"]]["question"]]
check("Spanish questions are translated", not identical, str(identical))

# No card may use a technical term before the card that defines it, in any learner-visible
# field. A topic has to teach its own vocabulary: no other topic can be assumed studied.
VOCABULARY = {
    "equation": r"\bequations?\b",
    "variable": r"\bvariables?\b",
    "linear-equation": r"linear equation",
    "system-term": r"systems? of linear equations",
    "vector-term": r"\bvectors?\b",
    "matrix-term": r"\bmatri(?:x|ces)\b",
    "scalar-term": r"\bscalars?\b",
    "span-term": r"\bspans?\b",
    "linear-combination": r"linear combination",
    "subspace-term": r"\bsubspaces?\b",
    "basis-term": r"\bbas[ie]s\b",
    "dimension-term": r"\bdimension\b",
    "rank-term": r"\brank\b",
    "null-space": r"null space|Nul\(A\)",
    "column-space": r"column space|Col\(A\)",
    "determinant-term": r"\bdeterminant",
    "eigenvector-term": r"\beigenvector",
    "eigenvalue-term": r"\beigenvalue",
    "transpose-term": r"\btranspose\b",
    "identity-matrix": r"identity matrix",
    "inverse-term": r"\binverse\b|\binvertible\b",
    "linear-transformation-term": r"linear transformation",
    "dot-product-term": r"dot product",
    "norm-term": r"\bnorm\b",
    "orthogonal-term": r"\borthogonal\b",
    "pivot-term": r"\bpivot",
    "free-variable": r"free variable",
}
VISIBLE = ("question", "answer", "term", "text", "alt")
for term_id, pattern in VOCABULARY.items():
    check(f"{term_id} is a card in this topic", term_id in order)
    if term_id not in order:
        continue
    expression = re.compile(pattern, re.IGNORECASE)
    for chunk in EN["chunks"][:order.index(term_id)]:
        text = " ".join(chunk.get(field, "") for field in VISIBLE)
        found = expression.search(text)
        check(f"{chunk['id']} must not use {term_id} vocabulary before it is defined",
              not found, found.group(0) if found else "")

if FAILURES:
    print(f"{len(FAILURES)} failure(s):")
    for failure in FAILURES:
        print("  -", failure)
    raise SystemExit(1)
print(f"all checks passed over {len(EN['chunks'])} cards in each language")
