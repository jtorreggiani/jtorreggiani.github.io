"""Run after Jekyll build; checks actual rendered navigation without browser dependencies."""
from html.parser import HTMLParser
from html import unescape
from pathlib import Path
import re
import unittest
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / '_site'
ENGINEERING = '/knowledge/applied-sciences/engineering/'


class Links(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.links = []
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        if tag == 'a':
            self.links.append(dict(attrs).get('href', ''))


def page(url):
    return (SITE / url.lstrip('/') / 'index.html').read_text()


class KnowledgeNavigation(unittest.TestCase):
    def test_whole_before_parts_across_all_page_types(self):
        checked = 0
        for source in (ROOT / 'knowledge').rglob('*.html'):
            match = re.search(r'^layout: (discipline|subdiscipline|topic|learning_path|page)$',
                              source.read_text(), re.M)
            if not match:
                continue
            url = '/' + str(source.relative_to(ROOT).with_suffix(''))
            if url.endswith('/index'):
                url = url[:-6]
            with self.subTest(page=url):
                text = page(url)
                headings = [unescape(re.sub('<[^>]+>', '', h)).strip()
                            for h in re.findall(r'<h2\b[^>]*>(.*?)</h2>', text, re.S)]
                if url == '/knowledge':
                    self.assertEqual(headings[:3], ['Map of subjects', 'Shared foundations', 'Using these notes'])
                    self.assertNotIn('class="term-list"', text)
                    self.assertNotIn('class="item-list"', text)
                    map_marker = 'id="disciplines-heading">Map of subjects'
                else:
                    self.assertEqual(headings[0], 'The whole, before the parts')
                    self.assertNotIn('What this is', headings)
                    if match[1] in ('topic', 'learning_path'):
                        self.assertEqual(headings[1], 'Terminology and core concepts')
                    else:
                        self.assertEqual(headings[1:3], ['Terminology', 'Core questions'])
                        self.assertIn('class="term-list"', text)
                        self.assertIn('class="item-list"', text)
                    path_title = 'Learning paths' if match[1] == 'discipline' else 'Learning path'
                    self.assertIn(path_title, headings)
                    map_marker = 'Map of related subjects' if match[1] in ('topic', 'learning_path') else 'Map of subjects'
                    self.assertLess(text.index(map_marker), text.index(headings[1] + '</h2>'))
                # Check actual map destinations, including nested engineering paths.
                opening = text.split(map_marker, 1)[1].split('<h2', 1)[0]
                destinations = Links(opening).links
                self.assertTrue(destinations)
                if match[1] in ('topic', 'learning_path'):
                    front = source.read_text().split('---', 2)[1]
                    discipline = re.search(r'^discipline: (.+)$', front, re.M)[1]
                    sub = re.search(r'^subdiscipline: (.+)$', front, re.M)[1]
                    self.assertIn(f'/knowledge/{discipline}/{sub}/', destinations)
                for href in destinations:
                    self.assertTrue(href)
                    path = urlsplit(href).path
                    if path.startswith('/knowledge/'):
                        self.assertNotIn('//', path)
                        self.assertTrue((SITE / path.lstrip('/') / 'index.html').exists(), href)
                checked += 1
        self.assertEqual(checked, 253)

    def test_python_highlighting_preserves_executable_source(self):
        relative = Path('knowledge/formal-sciences/computer-science/algorithms-and-analysis')
        for source in (ROOT / relative).glob('*.html'):
            with self.subTest(algorithm=source.stem):
                authored = re.search(r'{% highlight python %}\n(.*?)\n{% endhighlight %}',
                                     source.read_text(), re.S).group(1)
                rendered = (SITE / relative / source.stem / 'index.html').read_text()
                code = re.search(r'<code class="language-python"[^>]*>(.*?)</code>',
                                 rendered, re.S).group(1)
                self.assertIn('<span class="k">', code)
                self.assertIn('<span class="nf">', code)
                self.assertNotIn('class="err"', code)
                plain = unescape(re.sub(r'<[^>]+>', '', code))
                self.assertEqual(plain.strip(), authored.strip())
                compile(plain, str(source), 'exec')

    def test_algorithm_learning_paths(self):
        parent = '/knowledge/formal-sciences/computer-science/algorithms-and-analysis/'
        slugs = ['binary-search', 'insertion-sort', 'merge-sort', 'quicksort',
                 'heapsort', 'breadth-first-search', 'depth-first-search',
                 'topological-sort', 'dijkstra', 'bellman-ford', 'kruskal',
                 'interval-scheduling', 'fibonacci', 'coin-change', 'zero-one-knapsack']
        hub = page(parent)
        self.assertIn('id="analysis-foundations"', hub)
        for index, slug in enumerate(slugs):
            url = parent + slug + '/'
            self.assertIn(url, Links(hub).links)
            text = page(url)
            crumb = re.search(r'<nav class="breadcrumb".*?</nav>', text, re.S).group()
            self.assertEqual(Links(crumb).links, [
                '/knowledge/', '/knowledge/formal-sciences/',
                '/knowledge/formal-sciences/computer-science/', parent])
            for stage in ('idea', 'trace', 'code', 'analysis', 'practice'):
                self.assertIn(f'id="{stage}"', text)
                self.assertIn(f'#{stage}', Links(text).links)
            pager = re.search(r'<nav class="topic-pager".*?</nav>', text, re.S).group()
            expected = []
            if index:
                expected.append(parent + slugs[index - 1] + '/')
            if index + 1 < len(slugs):
                expected.append(parent + slugs[index + 1] + '/')
            self.assertEqual(Links(pager).links, expected)

    def test_systems_thinking_learning_paths(self):
        parent = '/knowledge/formal-sciences/systems-and-information-theory/systems-thinking-fundamentals/'
        slugs = ['hard-systems', 'system-dynamics', 'cybernetics',
                 'soft-systems', 'critical-systems', 'complexity']
        hub = page(parent)
        self.assertIn('<h1 class="page-title">Systems Thinking</h1>', hub)
        for index, slug in enumerate(slugs):
            url = parent + slug + '/'
            self.assertIn(url, Links(hub).links)
            text = page(url)
            crumb = re.search(r'<nav class="breadcrumb".*?</nav>', text, re.S).group()
            self.assertEqual(Links(crumb).links, [
                '/knowledge/', '/knowledge/formal-sciences/',
                '/knowledge/formal-sciences/systems-and-information-theory/', parent])
            for stage in ('idea', 'trace', 'method', 'limits', 'practice'):
                self.assertIn(f'id="{stage}"', text)
                self.assertIn(f'#{stage}', Links(text).links)
            self.assertNotIn('#code', Links(text).links)
            self.assertNotIn('Data Structures', text)
            self.assertNotIn('Previous algorithm', text)
            pager = re.search(r'<nav class="topic-pager".*?</nav>', text, re.S).group()
            expected = []
            if index:
                expected.append(parent + slugs[index - 1] + '/')
            if index + 1 < len(slugs):
                expected.append(parent + slugs[index + 1] + '/')
            self.assertEqual(Links(pager).links, expected)

    def test_all_knowledge_links_resolve(self):
        pages = list((SITE / 'knowledge').rglob('*.html'))
        self.assertGreater(len(pages), 230)
        for source in pages:
            text = source.read_text()
            self.assertNotIn('Liquid Exception', text)
            for href in Links(text).links:
                path = unquote(urlsplit(href).path)
                if not path.startswith('/knowledge/'):
                    continue
                target = SITE / path.lstrip('/')
                if path.endswith('/'):
                    target /= 'index.html'
                self.assertTrue(target.is_file(), f'{source}: broken link {href}')

    def test_branches_and_breadcrumbs(self):
        index = page(ENGINEERING)
        self.assertIn(ENGINEERING, Links(page('/knowledge/')).links)
        for branch in ('mechanical', 'electrical', 'civil', 'chemical', 'software'):
            url = ENGINEERING + branch + '-engineering/'
            self.assertIn(url, Links(index).links)
            self.assertNotIn(url, Links(page('/knowledge/')).links)
            self.assertIn('Applied Sciences', page(url))
        url = ENGINEERING + 'software-engineering/software-design-and-architecture/'
        text = page(url)
        crumb = re.search(r'<nav class="breadcrumb".*?</nav>', text, re.S).group()
        self.assertEqual(Links(crumb).links, [
            '/knowledge/', '/knowledge/applied-sciences/', ENGINEERING,
            ENGINEERING + 'software-engineering/'])
        self.assertIn('Software Design &amp; Architecture', crumb)

    def test_nested_prerequisites_and_reverse_links(self):
        mechanical = ENGINEERING + 'mechanical-engineering/mechanics-of-materials/'
        civil = ENGINEERING + 'civil-engineering/civil-and-structural/'
        self.assertIn(mechanical, Links(page(civil)).links)
        self.assertIn(civil, Links(page(mechanical)).links)
        design = ENGINEERING + 'software-engineering/software-design-and-architecture/'
        agents = '/knowledge/applied-sciences/artificial-intelligence/agents-and-tool-use/'
        self.assertIn(design, Links(page(agents)).links)
        self.assertIn(agents, Links(page(design)).links)
        self.assertIn('Applied Sciences &rsaquo; Engineering &rsaquo; Software Engineering', page(agents))
        self.assertIn('Mechanical Engineering', page('/knowledge/'))

    def test_redirects_point_directly_to_canonical_pages(self):
        redirects = list((ROOT / 'knowledge').rglob('*.html'))
        count = 0
        for source in redirects:
            match = re.search(r'^redirect_to: (.+)$', source.read_text(), re.M)
            if not match:
                continue
            target = match[1].strip('"\'')
            source_url = '/' + str(source.parent.relative_to(ROOT)) + '/'
            rendered = page(source_url)
            self.assertIn(f'content="0; url={target}"', rendered)
            self.assertIn(target, Links(rendered).links)
            self.assertNotIn('http-equiv="refresh"', page(target))
            count += 1
        self.assertEqual(count, 35)


if __name__ == '__main__':
    unittest.main()
