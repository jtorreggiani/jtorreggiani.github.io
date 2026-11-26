# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Personal website for Joe Torreggiani, served at **joetorreggiani.com** via GitHub Pages. Based on [Chuck Groom's one-page bio template](https://github.com/chuckgroom/onepage-bio). Single-page portfolio/resume site. Blog infrastructure exists (`_posts/`, `_includes/blog_grid.html`, `_layouts/post.html`) but is currently **off** while the first post is being refined. It is gated by the `blog_enabled` flag in `_config.yml` — set it to `true` to add the nav link, the home-page Blog section, and feed discovery. Do not wrap the Liquid include in an HTML comment instead -- Jekyll still renders the include and its full output ships inside the comment.

## Build & Development

```bash
# Install dependencies
bundle install

# Serve locally with live reload (http://localhost:4000)
bundle exec jekyll serve

# Build static site to _site/
bundle exec jekyll build
```

No CI/CD configuration — GitHub Pages builds automatically on push to `main`.

## Architecture

**Jekyll 4.3.3** static site with a single-page layout:

- `_config.yml` — Site metadata, color scheme, social links, and personal info. Content changes (name, tagline, skills, colors) are configured here, not in templates.
- `_layouts/default.html` — The only HTML layout. Full page structure: navbar, header (profile image + name + tagline), three content sections, footer.
- `_layouts/style.css` — CSS "layout" that concatenates Bootstrap CSS, custom CSS, and any page CSS content via Liquid templating.
- `style.css` — Root CSS file that uses the style layout (entry point for the CSS pipeline).

**Knowledge base** (`/knowledge/`): three levels — discipline > subdiscipline > topic.
`_data/knowledge.yml` is the single source of truth for the whole taxonomy; every page
under `/knowledge/` renders its title, summary, and links from it. Topic order within a
subdiscipline is the intended learning order, so each topic implicitly assumes the one
before it. `requires` lists prerequisites that live *outside* the current subdiscipline —
this is how overlap between disciplines is handled without duplicating a topic: it is
filed in exactly one canonical place and everything that needs it points there by
`discipline/subdiscipline/topic` reference. The reverse direction ("Relied on by") is
computed at build time from those references by `_includes/knowledge_dependents.html`.
Cross-cutting topics are called out on the landing page via `_data/knowledge_foundations.yml`.

GitHub Pages permits no page-generator plugin, so each URL needs a real file. Do not
hand-write those stubs — after editing `_data/knowledge.yml`, run `just knowledge`
(`ruby script/knowledge.rb`) to create and prune them. `just knowledge-check` validates
without writing: it verifies every `requires` reference resolves, that `requires` is only
used across subdisciplines, and that the prerequisite graph (declared *and* sequential
edges) has no cycles. Layouts: `discipline.html`, `subdiscipline.html` (renders the
ordered learning path), `topic.html` (leaf — prerequisites, computed dependents, prev/next).

**Content sections** (in `_includes/`):
- `about_me.html` — Bio narrative (#about)
- `interests.html` — Skills, projects, research areas, personal interests grid (#interests)

**CSS/JS stack:**
- Bootstrap 3.2.0 (Bootswatch Flatly theme) — in `_includes/css/bootstrap.min.css`
- Custom styles — in `_includes/css/main.css` (fonts: Montserrat headings, Lato body)
- Font Awesome 4.x — in `css/font-awesome/`
- jQuery 1.11.0, Bootstrap JS, jQuery Easing — in `js/`
- `js/freelancer.js` — Smooth scrolling, floating labels, navbar scroll spy, mobile menu toggle
- `js/cbpAnimatedHeader.js` — Navbar shrink-on-scroll effect

## Key Details

- Custom domain configured in `CNAME` file (joetorreggiani.com)
- Site colors are defined in `_config.yml` under `color` and used via `{{ site.color.primary }}` etc. in templates
- Social network links are in `_config.yml` under `networks` and rendered in the footer
- No Sass preprocessing is used despite jekyll-sass-converter being in the dependency tree — CSS is plain and concatenated via Liquid
- The `_includes/css/` directory is an unconventional location for stylesheets (inherited from the template)
