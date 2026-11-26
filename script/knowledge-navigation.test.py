"""Run after Jekyll build; checks actual rendered navigation without browser dependencies."""
from html.parser import HTMLParser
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
        self.assertIn('6 disciplines, 34 learning paths,', page('/knowledge/'))
        self.assertIn('190 topics.', page('/knowledge/'))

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
            target = match[1]
            source_url = '/' + str(source.parent.relative_to(ROOT)) + '/'
            rendered = page(source_url)
            self.assertIn(f'content="0; url={target}"', rendered)
            self.assertIn(target, Links(rendered).links)
            self.assertNotIn('http-equiv="refresh"', page(target))
            count += 1
        self.assertEqual(count, 35)


if __name__ == '__main__':
    unittest.main()
