# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Personal website for Joe Torreggiani, served at **joetorreggiani.com** via Cloudflare
Workers (static assets Worker; `cf deploy` from `cloudflare.config.ts` / `wrangler.config.ts`,
see the `deploy` recipe in `justfile`). GitHub Pages is retired. Originally based on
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
just knowledge        # paused legacy generator; not used for active cards
just knowledge-check  # archived taxonomy check, not active card validation
```

Knowledge checks and tests live in `script/`; see `KNOWLEDGE.md` for commands.
Run `just build` after template edits. Active knowledge routes require the local
page-generator plugin; see the publication note below.

Any new root-level development file (notes, scripts, markdown) must be added to `exclude`
in `_config.yml`. Otherwise Jekyll processes it as a Liquid template and stray `{% ... %}`
text becomes a hard build failure — or, if it parses, it gets published to the live site
(this happened with `INFRA-IDS.local.md` during the Cloudflare migration; also excluded:
`CNAME`, `wrangler.config.ts`, `cloudflare.config.ts`).

## Architecture

### Layout chain

`_layouts/base.html` is the only full HTML document — `<head>`, meta/OG tags, nav, `<main>`,
footer, scripts. Everything else inherits from it:

- `default.html` — home page: hero (from `_config.yml`) + `about_me`, optional `blog_grid`, `contact` includes
- `page.html` — generic title/subtitle header + content (`/work/`, `/knowledge/`)
- `post.html`, `knowledge_index.html`, and `knowledge_topic.html`

`resume.html` uses `base` directly because it supplies its own header.

Content-level copy lives in `_config.yml` (name, tagline, `skills`, `social`, `color`) and
in `_includes/about_me.html` / `contact.html` — not in layouts.

### Résumé versions

`_data/resume.yml` holds every résumé fact. `_data/resume_variants.yml` defines the
tailored versions (`staff-engineer`, `ai-engineer`, `instructor`, `tpm`), which may only
reorder, retitle, and trim — a variant must never claim something the base résumé does
not. A variant sets `headline`/`summary`, an ordered subset of skill-group `skills`
labels, and an ordered subset of `experience` organizations; bullet-level trimming lives
on the bullet itself in `resume.yml` as `except:`/`versions:` on a highlight mapping
(`{text:, except: [tpm]}`).

`script/lib/resume_variants.rb` resolves base + spec into a plain-string document, and
is shared by three callers so nothing can drift: `_plugins/resume_variants.rb` (generates
`/resume/<slug>/` and `/resume/<slug>/print/` in memory, English only, `noindex`, and
flattens `site.data.resume` for the untailored pages), `script/resume.mjs` (renders
`downloads/joe-torreggiani-resume-<slug>.{pdf,txt}` alongside the `en`/`es` pair), and
`script/site.rb` (shape-checks `es.json` against the resolved résumé, since highlight
mappings are not mirrored in Spanish). Run `just resume` after résumé edits.

`/resume/` remains the canonical résumé in English and Spanish; the versions are
unlisted, for applications.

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

Read `AGENTS.md` and the active “Authoring new knowledge content” section of
`KNOWLEDGE.md` before editing knowledge content. They describe the current card
model and the user’s learning-design requirements. Documentation below the
archived-system notice in `KNOWLEDGE.md` is historical.

Topic placements and inline content live in `_data/knowledge_catalog/en.json` and `es.json`.
Canonical shared definitions live in `_data/knowledge_chunks/en.json` and `es.json`;
reuse them through `chunk_ref` while preserving local IDs and prerequisites.
`_plugins/knowledge_catalog.rb` generates routes in memory; `_layouts/knowledge_index.html`,
`_layouts/knowledge_topic.html`, and `_includes/knowledge_chunk.html` provide the
shared presentation. Never create or regenerate individual knowledge HTML pages.
Cards have explicit questions, hidden answers, verified source IDs, and an ordered
prerequisite sequence. Author both languages together, with matching stable IDs.

The former pages were moved out of this repository to
`~/Organizer/work/personal/archive/knowledge-2026-12-05/`. The legacy taxonomy,
content blocks, generator, and review-mode rules are not the active authoring path.
Do not run `script/knowledge.rb` to publish new material. `just knowledge` is paused;
`just knowledge-check` checks the archived taxonomy, not the current cards.

Use `ruby script/knowledge-chunks.test.rb`, substantive topic checks, a normal
Jekyll build, and the built-page tests listed in `KNOWLEDGE.md`. The active page
generator requires plugins enabled; the site is built locally (`just build`,
JEKYLL_ENV=production) and deployed from `_site/` with `just deploy`, so custom
plugins run in the published build.

## Site languages

`_data/languages.yml` drives the language select beside the theme toggle. All
published pages currently have English and Spanish routes. `script/site.rb`
generates ordinary localized pages and `_data/site_routes.json`; active knowledge
routes are generated by `_plugins/knowledge_catalog.rb` during the Jekyll build. Shared UI/prose lives in `_data/site_copy/`, page metadata in
`_data/site_pages/`, and localized résumé/project data in their `*_localized/`
directories. Edit source data, not generated `es/` pages. See `TRANSLATIONS.md`.
Machine translations require editorial review; source hashes certify freshness,
not translation accuracy. Preserve code, formulas, citations, and identifiers.
