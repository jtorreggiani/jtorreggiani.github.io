"""Execute teaching snippets and compare them with independent small-input answers."""
from pathlib import Path
from itertools import combinations, product
import random
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
PAGES = ROOT / 'knowledge/formal-sciences/computer-science/algorithms-and-analysis'


def example(slug):
    source = (PAGES / (slug + '.html')).read_text()
    code = re.search(r'{% highlight python %}\n(.*?)\n{% endhighlight %}', source, re.S).group(1)
    scope = {}
    exec(compile(code, str(PAGES / (slug + '.html')), 'exec'), scope)
    return scope


class AlgorithmExamples(unittest.TestCase):
    def test_every_published_example_runs(self):
        pages = list(PAGES.glob('*.html'))
        self.assertEqual(len(pages), 15)
        for page in pages:
            with self.subTest(page=page.stem):
                example(page.stem)

    def test_sorts_and_search_against_reference(self):
        sorts = [example(slug)[name] for slug, name in [
            ('insertion-sort', 'insertion_sort'), ('merge-sort', 'merge_sort'),
            ('quicksort', 'quicksort'), ('heapsort', 'heapsort')]]
        search = example('binary-search')['binary_search']
        for n in range(7):
            for values in product((-1, 0, 1), repeat=n):
                expected = sorted(values)
                for sort in sorts:
                    self.assertEqual(sort(list(values)), expected)
                for target in (-2, -1, 0, 1, 2):
                    index = search(expected, target)
                    if target in expected:
                        self.assertGreaterEqual(index, 0)
                        self.assertEqual(expected[index], target)
                    else:
                        self.assertEqual(index, -1)

    def test_graphs_against_all_pairs_distances(self):
        bfs = example('breadth-first-search')['bfs']
        dfs = example('depth-first-search')['dfs']
        dijkstra = example('dijkstra')['dijkstra']
        bellman = example('bellman-ford')['bellman_ford']
        rng = random.Random(4077)
        for _ in range(40):
            vertices = list(range(5))
            graph = {v: [] for v in vertices}
            edges = []
            for u, v in product(vertices, repeat=2):
                if rng.random() < .25:
                    weight = rng.randrange(6)
                    graph[u].append((v, weight))
                    edges.append((u, v, weight))
            for weighted in (False, True):
                distances = [[float('inf')] * 5 for _ in vertices]
                for v in vertices:
                    distances[v][v] = 0
                for u, v, w in edges:
                    distances[u][v] = min(distances[u][v], w if weighted else 1)
                for k, u, v in product(vertices, repeat=3):
                    distances[u][v] = min(distances[u][v], distances[u][k] + distances[k][v])
                for start in vertices:
                    expected = {v: distances[start][v] for v in vertices
                                if distances[start][v] != float('inf')}
                    if weighted:
                        self.assertEqual(dijkstra(graph, start), expected)
                        full = bellman(vertices, edges, start)
                        self.assertEqual(full, dict(enumerate(distances[start])))
                    else:
                        adjacency = {v: [u for u, _ in graph[v]] for v in vertices}
                        self.assertEqual(bfs(adjacency, start), expected)
                        order = dfs(adjacency, start)
                        self.assertEqual(set(order), set(expected))
                        self.assertEqual(len(order), len(set(order)))

    def test_graph_failures_and_ordering(self):
        topo = example('topological-sort')['topological_sort']
        with self.assertRaises(ValueError):
            topo({'A': ['B'], 'B': ['A']})
        graph = {'A': ['C'], 'B': ['C', 'D'], 'C': ['D'], 'isolated': []}
        order = topo(graph)
        self.assertEqual(set(order), {'A', 'B', 'C', 'D', 'isolated'})
        for u, neighbors in graph.items():
            for v in neighbors:
                self.assertLess(order.index(u), order.index(v))
        with self.assertRaises(ValueError):
            example('dijkstra')['dijkstra']({'A': [('B', -1)]}, 'A')
        bellman = example('bellman-ford')['bellman_ford']
        with self.assertRaises(ValueError):
            bellman(['A', 'B'], [('A', 'B', -2), ('B', 'A', 1)], 'A')
        self.assertEqual(bellman(['A', 'B'], [('B', 'B', -1)], 'A')['A'], 0)

    def test_optimization_against_exhaustive_subsets(self):
        knapsack = example('zero-one-knapsack')['knapsack']
        schedule = example('interval-scheduling')['interval_schedule']
        rng = random.Random(15)
        for _ in range(60):
            items = [(rng.randrange(1, 6), rng.randrange(1, 10)) for _ in range(6)]
            capacity = rng.randrange(12)
            subsets = [s for n in range(7) for s in combinations(items, n)]
            expected = max(sum(v for _, v in s) for s in subsets
                           if sum(w for w, _ in s) <= capacity)
            self.assertEqual(knapsack(items, capacity), expected)
            intervals = [(start, start + duration) for start, duration in items]
            subsets = [sorted(s) for n in range(7) for s in combinations(intervals, n)]
            expected = max(len(s) for s in subsets
                           if all(a[1] <= b[0] for a, b in zip(s, s[1:])))
            self.assertEqual(len(schedule(intervals)), expected)

    def test_coin_change_against_breadth_first_amounts(self):
        coins_needed = example('coin-change')['min_coins']
        for coins in ([], [2], [1, 3, 4], [2, 5, 7]):
            distances = {0: 0}
            queue = [0]
            for amount in queue:
                for coin in coins:
                    nxt = amount + coin
                    if nxt <= 30 and nxt not in distances:
                        distances[nxt] = distances[amount] + 1
                        queue.append(nxt)
            for amount in range(31):
                self.assertEqual(coins_needed(coins, amount), distances.get(amount, -1))

    def test_kruskal_against_exhaustive_spanning_trees(self):
        kruskal = example('kruskal')['kruskal']
        vertices = list('ABCD')
        edges = [('A', 'B', 3), ('A', 'C', -1), ('A', 'D', 7),
                 ('B', 'C', 2), ('B', 'D', 4), ('C', 'D', 1)]
        candidates = []
        for subset in combinations(edges, 3):
            reached = {'A'}
            for _ in vertices:
                for u, v, _ in subset:
                    if u in reached or v in reached:
                        reached.update((u, v))
            if len(reached) == len(vertices):
                candidates.append(sum(w for _, _, w in subset))
        result = kruskal(vertices, edges)
        self.assertEqual(len(result), 3)
        self.assertEqual(sum(w for _, _, w in result), min(candidates))


if __name__ == '__main__':
    unittest.main()
