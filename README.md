# Personal Website

Based on Chuck Groom's [one-page bio repo](https://github.com/chuckgroom/onepage-bio). 

Review is disabled on GitHub Pages and in default builds. Use `just start` to
enable personal review at `http://localhost:4077`. This loads `_config.local.yml`;
the review interface and script are included only when its opt-in flag is true
and the Jekyll environment is `development`. `just build` creates the production
site without review controls or review storage activity. History stays in your
browser, separately for each origin (hostname and port); production history does
not automatically transfer to localhost.

Use `just preview-production` to view the production experience at
`http://localhost:4078`, with review disabled. It uses a separate output directory
and port so it can run alongside `just start`. Stop either server with Ctrl+C.

All knowledge disciplines support a browser-local review mode at discipline, subdiscipline,
and topic levels. Each card has a question or single-gap cloze title and concise
answer text. Answers are hidden until revealed, including on revisits. Queues
follow the page's reading order: terminology, authored recall items, and individual
worked steps with the problem and preceding step as cues. Explanatory paragraphs
stay on the reading page; they are not automatically converted into memory tests.
Sources, dates, and page context stay in Details. Reveal and skip record nothing;
grading does. After revealing, grade the card Again, Hard, Good, or Easy (keys 1–4
in review mode) and SM-2 schedules the next showing. Reading the page, clicking any
recall prompt opens that one card — with the same detail as review mode — in a
side panel, so a single item can be reviewed and graded without starting a queue.

Write recall items as one essential fact or relationship per question. Include
conditions in the prompt, use a short answer, split list-recall and multi-part
questions, and use `[…]` for a single missing concept. Preserve mathematical
markup. Concept headings are not shown beside prompts because they can reveal the
answer. New overview facts belong in `core` in `_data/knowledge.yml`; topic items
belong in the page's `item-list`. A worked step should test one inference, not a
whole derivation. Editing a card's content starts its review history afresh; older
unchanged recall cards keep their history.

`js/knowledge-review.js` extracts cards from the rendered semantic HTML. Review
records use a versioned, page-specific localStorage key and content-based card IDs
so reordering preserves history and changing an answer creates an unreviewed item.
Records contain the last-reviewed timestamp, review count, last grade, ease factor,
repetitions, interval, lapse count, and due date; records in the earlier
count-and-timestamp format are migrated as one passing grade. Passages report the
most recent review among their own items. Queues are due, whole page, or unreviewed.
Clearing browser data removes the records; there is no cross-device sync. If storage
fails, review continues for the current visit.

Build with `just build` and validate the taxonomy with
`ruby script/knowledge.rb --check`. For review interaction checks, first build with
`JEKYLL_ENV=development bundle exec jekyll build --config _config.yml,_config.local.yml`.
Interaction checks use jsdom 26:
`NODE_PATH=/path/to/node_modules node script/knowledge-review.test.cjs`.
These check every discipline, subdiscipline, and topic page; native dialog layout and keyboard focus
should also be checked in a browser.

All pages share `site-main` on the base layout's `main` element. Section containers
use the same maximum width and responsive `--content-gutter`; navigation and footer
use the same gutters. Header and section backgrounds span the full viewport.
`container--narrow` limits its children's reading length without shifting the
container's left edge. Home, Work, Resume, posts, and knowledge pages share this
alignment; headings, prose, and calls to action start on the same content boundary.
The separate full-screen review dialog retains its centered focus layout.

Review launch buttons occupy the right column of the knowledge page header and
stack below the introduction on small screens. Header overviews contain no review
counts or storage messages. Review controls remain visible and share the card's
reading column; totals, timestamps, keyboard help, and sources live in a collapsible
right panel (below the card on mobile). The knowledge index is navigation only.

The `/projects/` gallery is driven by `_data/projects.yml`. Add or reorder entries
there to update project titles, descriptions, categories, and destination links.
Each entry can use an optional local `image` path and `image_alt`; otherwise
`mark`, `caption`, and `visual` provide typographic artwork. The built-in visual
styles are `logic`, `knowledge`, `collective`, and `research`.
Projects without a public destination can omit `url` and set `status` (for example,
"In development"); they render as unlinked cards until a URL is added.

### Resume downloads

Edit `_data/resume.yml` for resume content and `_config.yml` for the name, email,
and social links. The web page and dedicated `/resume/print/` layout share Liquid
partials. The print layout uses bundled, OFL-licensed Inter fonts and does not
load the site's navigation, theme, animations, or external font services.

Install the pinned export dependencies once:

```sh
npm ci
npx playwright install chromium
```

After editing resume content, templates, print styles, or contact details:

```sh
just resume
just build
```

`just resume` builds production HTML in a temporary directory, renders it with
Chromium, and generates `downloads/joe-torreggiani-resume.pdf` and `.txt`.
It copies the pinned fonts and their license into `assets/fonts/`. It requires
Ruby/Bundler, Node.js, and permission to start a local loopback server.
The text export contains the full resume, explicit URLs, and ordinary bullets.
Review both PDF pages for pagination and check text selection after changes;
longer content can increase the page count. Tagged output is enabled, but is not
in itself a certification of PDF accessibility.

Commit the generated downloads and fonts with content changes. GitHub Pages
serves these static assets without Node.js or a custom deployment workflow.
`just build` alone does not regenerate downloads. Download links work without
JavaScript and respect the configured `baseurl`.
