# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Personal website for Joe Torreggiani, served at **joetorreggiani.com** via GitHub Pages
(custom domain in `CNAME`). Originally based on
[Chuck Groom's one-page bio template](https://github.com/chuckgroom/onepage-bio), but the
template's stack (Bootstrap, jQuery, Font Awesome) has been removed — the CSS and JS are
now hand-written.

Pages: home (`index.html`), `/work/`, `/resume/`, the `/knowledge/` tree, and the blog.
The blog is **off**: `_posts/` and `_includes/blog_grid.html` build, but are gated by the
`blog_enabled` flag in `_config.yml` — set it to `true` to add the nav link, the home-page
Blog section, and feed discovery. Do not wrap the Liquid include in an HTML comment
instead — Jekyll still renders the include and its full output ships inside the comment.

## Build & Development

Recipes live in `justfile`; the underlying commands work on their own too.

```bash
just install          # bundle install
just start            # bundle exec jekyll serve  -> http://localhost:4077 (port set in _config.yml)
just build            # bundle exec jekyll build  -> _site/
just clean
just knowledge        # regenerate knowledge pages from JSON/YAML and shared templates
just knowledge-check   # validate the taxonomy without writing (exits non-zero on drift)
```

Knowledge checks and tests live in `script/`; see `KNOWLEDGE.md` for commands.
GitHub Pages builds on push to `main` — run `just build` after template edits.

Any new root-level development file (notes, scripts, markdown) must be added to `exclude`
in `_config.yml`. Otherwise Jekyll processes it as a Liquid template and stray `{% ... %}`
text becomes a hard build failure on GitHub Pages.

## Architecture

### Layout chain

`_layouts/base.html` is the only full HTML document — `<head>`, meta/OG tags, nav, `<main>`,
footer, scripts. Everything else inherits from it:

- `default.html` — home page: hero (from `_config.yml`) + `about_me`, optional `blog_grid`, `contact` includes
- `page.html` — generic title/subtitle header + content (`/work/`, `/knowledge/`)
- `post.html`, and the three knowledge layouts below

`resume.html` uses `base` directly because it supplies its own header.

Content-level copy lives in `_config.yml` (name, tagline, `skills`, `social`, `color`) and
in `_includes/about_me.html` / `contact.html` — not in layouts.

### CSS pipeline

Plain CSS, no Sass. `style.css` (root) uses the `style` layout, which is literally
`{% include css/main.css %}` — so **`_includes/css/main.css` is a Liquid template**, not a
static asset. It interpolates `{{ site.color.* }}` into `:root` custom properties, which is
why it must be included rather than linked. It is one ~2400-line numbered-section file; keep
new rules in the matching section.

Theming: light tokens on `:root`, dark overrides in `[data-theme="dark"]`. The attribute is
set on `<html>` by an inline script in `base.html` (reads `localStorage.theme`, else
`prefers-color-scheme`) to avoid a flash of the wrong theme; `js/main.js` owns the toggle and
follows the system preference until the reader chooses explicitly.

`js/main.js` is vanilla, ~170 lines: mobile nav (with Escape/click-away/focus-out handling),
scrolled-nav state, theme toggle, and scroll-reveal of `.section` elements.

### Accessibility conventions

These are load-bearing in this codebase and the CSS comments record the reasoning — preserve
them when editing. Colour tokens carry measured contrast ratios in comments
(`--color-text-muted` must stay ≥4.5:1 on `--color-bg-subtle`); there is a skip link,
one focus-ring style defined against a theme-flipping token, `aria-current` on the active
nav item, a `.visually-hidden` helper that must never hide real content, a
`prefers-reduced-motion` opt-out on the theme crossfade and reveal animation, and a
`forced-colors` block. The scroll-reveal has a timeout safety net so a JS failure can never
leave the page blank.

### Knowledge base (`/knowledge/`)

References are required content. Use `_data/knowledge_sources.yml` and the
`knowledge_citation.html` include to attach specific supporting references to
explanations, recall answers, and worked solutions. Read the source before assigning
it; a general bibliography does not validate a claim. An include without `refs`
marks unfinished sourcing as “Citation needed”; such answers and solutions cannot
enter local review. Preserve these markers until actual support has been checked.
Full sourcing is still unfinished. Do not claim that structural coverage certifies
the content. See the reference policy and strict citation check in `KNOWLEDGE.md`.

Hierarchy: discipline > optional nested group > subdiscipline > topic.
Engineering is nested under Applied Sciences, with Mechanical, Electrical, Civil,
Chemical, and Software Engineering paths alongside shared Engineering Foundations. `_data/knowledge.yml` is the single source
of truth; every page under `/knowledge/` renders its title, summary, and links from it.

- **Topic order is the intended learning order** — each topic implicitly assumes the one before it.
- `requires` lists prerequisites that live *outside* the current subdiscipline. This is how
  overlap between disciplines is handled without duplicating a topic: each topic is filed in
  exactly one canonical place and anything that needs it points there by
  `discipline/[group/]subdiscipline/topic` reference. The reverse direction ("Relied on by") is
  computed at build time by `_includes/knowledge_dependents.html`; `_includes/knowledge_ref.html`
  renders one reference as a link plus its trail.
- Every subdiscipline carries a `definition` (one plain sentence), an `overview` mapping related subjects,
  a concrete `example`, a `terms` glossary, and a `core` list of prompt/answer pairs, written to Wozniak's twenty
  rules and rendered in mastery order: “The whole, before the parts” and subject map, then terminology, core questions, and learning path. The
  standing rule for all knowledge content is **introduce a term before mentioning it** —
  the glossary defines each term of art, and core items exercise terms rather than re-define
  them. One fact per item, shortest correct answer, no prompt that asks for a set.
  `just knowledge-check` enforces presence plus the length and set rules.
- All six broad disciplines also have a definition, example, and core recall item.
  All 190 topics now have notes: 76 introductory treatments were added on 2026-11-25;
  the existing longer treatments remain. Introductory notes contain definitions,
  focused recall questions, an example with collapsible reasoning, and further reading.
  Do not describe the topic map as mostly placeholders or these introductions as exhaustive.
- Subdiscipline `sources` contain titled URLs; `reviewed` records the date of the core
  overview review, not a claim that every linked book or topic was fully fact-checked.
  `just knowledge-check` also checks examples, source fields, review dates, and topic
  content/source-section presence. It cannot assess factual correctness, glossary
  completeness, or whether a prompt truly tests only one idea; those need editorial review.
- `_data/knowledge_foundations.yml` calls out cross-cutting topics on the landing page.
- Layouts: `discipline.html`, `subdiscipline.html` (the ordered learning path),
  `topic.html` (leaf — prerequisites, computed dependents, prev/next, step N of M).

GitHub Pages permits no page-generator plugin, so each URL needs a real file. Do not
hand-write those pages — after editing the content or taxonomy, run `just knowledge`.

`script/knowledge.rb` owns complete generated page sources, including the landing
page and published Spanish translations. Author topic/child content in
`_data/knowledge_content/en/*.json`, Spanish equivalents in `es/`, and UI text in
`_data/knowledge_ui/`. Shared block templates live under `script/templates/`.
Do not edit generated HTML bodies. Read `KNOWLEDGE.md` for the block schema and
translation revision workflow. Run `just knowledge` after content edits and commit
the generated output. Navigation changes require
`python3 script/knowledge-navigation.test.py` after a fresh build; language changes
also require `script/knowledge-localization.test.cjs` against a development build.

`just knowledge-check` validates without
writing: every `requires` and foundation reference resolves, `requires` is only used across
subdisciplines, no duplicate topic refs, and the prerequisite graph (declared *and*
sequential edges) has no cycles.

## Site languages

`_data/languages.yml` drives the language select beside the theme toggle. All
published pages currently have English and Spanish routes. `script/site.rb`
generates ordinary localized pages and `_data/site_routes.json`; `just knowledge`
runs both generators. Shared UI/prose lives in `_data/site_copy/`, page metadata in
`_data/site_pages/`, and localized résumé/project data in their `*_localized/`
directories. Edit source data, not generated `es/` pages. See `TRANSLATIONS.md`.
Machine translations require editorial review; source hashes certify freshness,
not translation accuracy. Preserve code, formulas, citations, and identifiers.
