# Active knowledge index

The previous knowledge pages were archived out of this repository to `~/Organizer/work/personal/archive/knowledge-2026-12-05/` (a snapshot with a SHA-256 manifest and `PAUSED` marker). The legacy generator is paused. The main navigation does not currently link to Knowledge.

The active `/knowledge/` and `/es/knowledge/` pages are tiny route files using `_layouts/knowledge_index.html`. Both render `_data/knowledge_catalog/<locale>.json`; discipline, subject, group, and topic pages are generated in memory by `_plugins/knowledge_catalog.rb`, with no individual HTML source files. Browsing pages share one layout; topics use a shared reading layout and typed chunk include. Both use the same catalog.

Each catalog entry has a stable `id`, `kind` (`discipline`, `group`, or `subdiscipline`), optional `parent_id`, localized `title`, `summary`, `keywords`, parent `context`, and optional `url`. Discipline and subject URLs lead to their new catalog pages. Topic records now have generated pages and ordered `chunks` arrays. The catalog includes six disciplines, 37 subjects, and the Engineering and Linguistics & Languages groups. The catalog also contains 236 topic titles and summaries; archived topic lessons remain unpublished. When content pages return, derive these search records from their authored data rather than duplicating their prose manually.

The shared template renders disciplines without JavaScript. `js/knowledge-search.js` enhances it with case-insensitive, accent-insensitive search across all records; all query words must match, with title matches ranked first. An empty query on the index shows only top-level disciplines. On a discipline page, it shows only immediate subjects and groups. Applied Sciences shows Engineering as a group; its foundations and branches appear inside Engineering. Searches still include descendants within the selected discipline. Subject pages show their immediate topics and search only within the subject. Each page links back to its parent, including the Engineering group. For a much larger catalog, the same record contract can feed a separately loaded index or search service without changing the page layout.

Build with `just build` or `bundle exec jekyll build`. The catalog generator requires a normal Jekyll build with local plugins enabled; GitHub Pages’ restricted branch build does not execute local plugins. Publishing these pages requires uploading the locally or CI-built `_site` output. The old `just knowledge` generation is intentionally paused. Run `node script/knowledge-search.test.cjs` with jsdom available after building to verify both locales and future topic search behavior.

Linguistics & Languages groups four subjects: Linguistics, Spanish, Italian, and Mandarin Chinese. Existing linguistics topics retain their IDs and URLs under the Linguistics subject. Spanish, Italian, and Mandarin Chinese each contain 15 ordered topic entry points. The sequences cover pronunciation, vocabulary, grammar, communication, literacy, and cultural variation. Topic lessons are not yet authored. The language being studied is separate from the English or Spanish display locale.

## Topic and chunk model

The reading hierarchy is **discipline → subject → topic → chunk**. A `subdiscipline` record is a subject. Engineering and Linguistics & Languages use the optional grouping between discipline and subject; interdisciplinary collections provide additional entry points without duplicating canonical records.

Topics own an ordered `chunks` array. Each placement has an ID stable within its topic and local `prerequisite_ids`. A placement can contain its own content, or reference a canonical chunk in `_data/knowledge_chunks/<locale>.json` with `chunk_ref`. Shared content owns the type, question, answer, and source IDs; placements cannot override it. Reuse a shared chunk whenever the recall target and meaning match, even if wording previously differed. Content strings are plain text and escaped during rendering.

| Type | Required content |
| --- | --- |
| `term` | `term`, `question`, `answer` |
| `question` | `question`, `answer` |
| `image` | `question`, local `image` path, descriptive `alt`, `answer` |
| `cloze` | `question`, `text` containing exactly one `{{blank}}` marker, `answer` |

Example:

```json
{
  "id": "identify-hundreds",
  "type": "question",
  "question": "What value does the 7 represent in 4,703?",
  "answer": "700, or seven hundreds.",
  "source_ids": ["arithmetic-operations"],
  "prerequisite_ids": ["place-value"]
}
```

The array defines reading order. Topic chunks render as a single-column ordered list of cards. Topic-local search filters the existing cards by their type, text, answers, and image descriptions; clearing restores the full list and preserves answer disclosure state. The same search-field include is shared with the catalog. Chunk IDs become `#chunk-<id>` anchors on the topic page, not separate HTML files. `_includes/knowledge_chunk.html` owns the four presentations; `_layouts/knowledge_topic.html` owns the page. Numbered citations link to references below. Every card requires an explicitly authored question as its heading, without a visible type label. Term questions ask for the meaning or definition; image questions specify what the learner should explain about the image; cloze questions introduce the text with its blank. Search result titles use the same question. All answers start hidden in keyboard-accessible disclosure controls. Terms reveal definitions, questions reveal answers, cloze cards show a blank and reveal the missing text, and images reveal their explanations. Images require alternative text.

`script/lib/knowledge_chunks.rb` validates content during every build. The plugin derives chunk search records from the content, including hidden answer text for matching and topic context. Search results show only the prompt, never an answer excerpt. Never author duplicate search records. English and Spanish share topic/chunk IDs and order.

All 236 topics have chunk containers. Arithmetic & Number has 185 sourced bilingual cards, including five visual exercises. The sequence covers place value, operations and their properties, factors and primes, signed numbers, fractions, decimals, ratios, percentages, number systems, powers, roots, and practical estimation. Vocabulary and methods precede their applications. Every arithmetic card declares same-topic `prerequisite_ids`; validation rejects missing, self-referential, duplicate, or later prerequisites. Older topics may omit this schema-optional field; every newly authored card must declare it. Original worked problems explain the steps and common misconceptions. Run `python3 script/arithmetic-cards.test.py` for exact numerical checks and `node script/arithmetic-cards.test.cjs` with jsdom available after building for references, search, localization, and hidden answers. Propositional Logic has 94 sourced cards in both languages: 21 term questions, 66 application questions, three cloze exercises, and four original visual exercises. Ancient World has 134 sourced cards in both languages, including three original visual sequence exercises. Its regional sequences cover early farming and urban societies through late antiquity, with date conventions, major transitions, influential people, and cross-regional comparisons. Approximate and disputed dates are identified; regional period boundaries are not presented as a universal chronology. Sources include OpenStax, museum collections, academic encyclopedias, and university resources. Run `NODE_PATH=/tmp/knowledge-introduction-checks/node_modules node script/ancient-world-cards.test.cjs` after building (or provide jsdom through your own environment) to check source coverage, bilingual parity, rendered disclosures, citations, and search. Critical Thinking has 147 sourced cards in both languages, including four original visual exercises. The sequence develops clarity, argument reconstruction, inference, evidence evaluation, fallacies, statistics, causation, research interpretation, cognitive biases, decisions, values, and constructive disagreement. Examples use invented scenarios and numerical data; references support the reasoning principles. Run `node script/critical-thinking-cards.test.cjs` with jsdom available after building to verify bilingual coverage, hidden answers, localized image URLs, numbered citations, search, and numerical exercises. Spanish diagrams are authored under `img/es/knowledge/` to match the base layout’s image localization. What Philosophy Is has 64 sourced introductory cards in both languages, including 22 terminology cards. It introduces the branches and methods, relationships to science and religion, diverse traditions, reading and evaluating arguments, disagreement, and philosophical progress. It uses the existing shared topic layout without new HTML pages or diagrams. Run `node script/philosophy-core-cards.test.cjs` with jsdom available after building to check coverage, translations, references, hidden answers, and search. Remaining topics explicitly show that their learning material is being prepared. Archived lessons have not been imported. Run `ruby script/knowledge-chunks.test.rb` and the built-page search tests to check the new model. `python3 script/propositional-cards.test.py` checks the logic card set, source coverage, and formula equivalences against every valuation.

Computation & Abstraction has 161 sourced bilingual cards, including four original visual exercises and three single-blank clozes. The prerequisite sequence moves from data and instructions through representations, control flow, functions, interfaces, data abstraction, recursion, correctness, language execution, efficiency, and computational limits. All cards declare earlier `prerequisite_ids`. Run `python3 script/computation-cards.test.py` for executable trace checks and `node script/computation-cards.test.cjs` with jsdom available after building for content, ordering, citations, localized diagrams, and search.

The computation set follows [Piotr Wozniak’s twenty rules](https://www.supermemo.com/en/blog/twenty-rules-of-formulating-knowledge): establish the overall model, teach basics first, and ask for one specific recall target per card. Introduce terminology before exercises; give enough context for a card to stand alone in search. Split multi-part questions and avoid list-recall prompts. Use short explanations, contrasting concepts, original examples, visual cues, and single-blank clozes where useful. Related cards reinforce an idea without expanding an individual answer into a checklist. Sources accompany answers, with access dates and edition context; they are not recall targets. The topic prioritizes foundational concepts over language-specific trivia. Personal associations, emotional cues, and troublesome-card revisions depend on the learner; do not invent personal experiences or force every technique into every card. Static card checks cannot establish that a reader understands the material or replace feedback from actual review. Length checks are regression guards, not proof of pedagogical quality. Editorial review: 5 December 2026.

Discrete Mathematics has 187 sourced bilingual cards, including four original diagrams and three single-blank clozes. Its prerequisite sequence covers sets and notation, logic and proof, functions, relations, counting, probability, sequences, induction, graphs, and modular arithmetic. Definitions precede their applications, including distinctions between membership and inclusion, image and codomain, permutations and combinations, and Euler and Hamiltonian traversal. Run `python3 script/discrete-cards.test.py` for independently calculated examples and `node script/discrete-cards.test.cjs` with jsdom available after building for the rendered content and search checks.

Atomic Theory has 84 sourced bilingual cards, including an original energy-level diagram. Definitions and prerequisites connect atomic structure, isotopes and ions, experimental evidence, spectra, and electron configurations. Run `python3 script/atomic-cards.test.py` for independent example checks, `node script/atomic-cards.test.cjs` with jsdom for built-page and search checks, and `node script/atomic-cards.browser.cjs` for mobile/desktop and keyboard checks. Both JavaScript checks accept `KNOWLEDGE_SITE_DIR` for a fresh build; browser screenshots go to `/tmp/atomic-*.png`.

Cybersecurity adds a new Computer Science topic with 222 bilingual cards, including three original diagrams and two cloze exercises. The sequence covers risk, identity, cryptography, networks, application and cloud security, software supply chains, vulnerability management, detection, response, recovery, OT, AI, post-quantum migration, privacy, and governance. Sources were reviewed on 5 December 2026; versioned guidance includes CSF 2.0, SP 800-63B-4, SP 800-61 Rev. 3, and OWASP Top 10:2025. It is a broad foundation for specialist study, not an exhaustive professional qualification. Run `python3 script/cybersecurity-cards.test.py` for independent SQL, access-policy, rate-limit, alert-precision, and recovery calculations. After building, run `node script/cybersecurity-cards.test.cjs` with jsdom available, and `node script/cybersecurity-browser.test.cjs` against the local server for bilingual mobile/desktop, keyboard disclosure, search, and image checks. Browser screenshots default to `/tmp/cybersecurity-review`. The active catalog now contains 236 topics.

Distributed Systems fills the Software Engineering topic of the same name with 277 bilingual cards, including four original diagrams and three single-blank clozes. The prerequisite sequence runs from nodes, messages, and partial failure through failure models, timing and clocks, happens-before and logical clocks, replication and quorums, conflict resolution and CRDTs, consistency models with CAP and PACELC, consensus, atomic commit and sagas, messaging semantics, partitioning and routing, reliability patterns, service objectives and operations, and design validation. Citations are primary papers and vendor engineering documentation reviewed on 5 December 2026; it is an introduction to the field, not a substitute for reading those papers. Run `python3 script/distributed-cards.test.py` for independently recomputed latency, availability, quorum, backoff, error-budget, fan-out, and event-ordering examples. After building, run `node script/distributed-cards.test.cjs` with jsdom available, and `node script/distributed-browser.test.cjs` against the local server for bilingual mobile/desktop, keyboard disclosure, search, and diagram checks. Browser screenshots default to `/tmp/distributed-review`.

What AI Is has 114 sourced bilingual cards, including two original diagrams and two single-blank clozes. The sequence introduces inputs, outputs, goals, algorithms, and models before symbolic reasoning, search, learning methods, neural networks, generative models, and agents. Evaluation cards distinguish generalization, dataset roles, accuracy, error types, bias, and human oversight. Definitions precede acronym use and application questions. Run `python3 script/what-ai-cards.test.py` for independent example and diagram checks, `node script/what-ai-cards.test.cjs` with jsdom after building for content and rendered-page checks, and `node script/what-ai-browser.test.cjs` for bilingual mobile/desktop and keyboard checks. The browser test defaults to port 4079; set `KNOWLEDGE_BASE_URL` for another preview. Screenshots stay in `/tmp/what-ai-review`.

Data Structures has 108 sourced cards in each language, including two original diagram exercises. Definitions and explicit prerequisites introduce interfaces, cost notation, arrays, linked lists, stacks, queues, maps, hashing, trees, heaps, and graph representations and traversal. Cards distinguish expected, amortized, and worst-case costs and state the assumptions behind operation bounds. Sources identify sections of Pat Morin’s open textbook. Run `python3 script/data-structures-cards.test.py` for independent operation traces and numerical examples, `node script/data-structures-cards.test.cjs` with jsdom after building for bilingual content and search checks, and `node script/data-structures-browser.test.cjs` for mobile/desktop and keyboard checks. The browser check defaults to port 4079 and saves screenshots in `/tmp/data-structures-review`. Set `KNOWLEDGE_BASE_URL` to use another preview.

Machine Learning Foundations has 126 sourced cards in each language. The sequence introduces learning tasks, linear models, losses, optimization, data splits, leakage, preprocessing, classification metrics, model families, and deployment monitoring. Each card has one recall target and explicit earlier prerequisites. Run `python3 script/machine-learning-cards.test.py` for independent calculations, encoding, voting, and threshold checks. After building, run `node script/machine-learning-cards.test.cjs` with jsdom for bilingual content, references, navigation, and search checks. Run `node script/machine-learning-browser.test.cjs` for mobile/desktop and keyboard checks in both languages; it defaults to port 4077 and saves screenshots in `/tmp/machine-learning-review`. Set `KNOWLEDGE_BASE_URL` for another preview.

Neural Networks & Deep Learning has 137 sourced cards in each language, including three original diagrams. The sequence introduces numerical representations, neural computations, losses, gradients, backpropagation, optimization, generalization, regularization, convolution, recurrent networks, attention, Transformers, autoencoders, and transfer learning. Each card has explicit prerequisites and a focused recall target. References include the 2016 Deep Learning textbook and the original attention and layer-normalization papers. Run `python3 script/neural-cards.test.py` for independent numerical examples and finite-difference gradient checks, `node script/neural-cards.test.cjs` with jsdom after building for bilingual rendering and search checks, and `node script/neural-browser.test.cjs` for mobile/desktop, keyboard, search, and diagram checks. The browser test defaults to port 4077, accepts `KNOWLEDGE_BASE_URL`, and saves screenshots in `/tmp/neural-review`.

Linear Algebra has 198 sourced cards in each language, including four original diagrams and three single-blank clozes. The prerequisite sequence opens with equations, variables, and solutions, then runs through linear equations and systems, vectors, linear combinations, span, elimination, independence, subspaces, bases, dimension and rank, linear transformations and matrix algebra, inverses, determinants, eigenvalues and diagonalization, orthogonality and projection, least squares, symmetric matrices, and the singular value decomposition. Definitions precede their applications, including the distinctions between a span and a basis, rank and nullity, one-to-one and onto maps, and algebraic multiplicity and the eigenspace. Citations are the Georgia Tech open textbook Interactive Linear Algebra, a LibreTexts open edition for abstract vector spaces and orthogonal diagonalization, MIT OpenCourseWare for the singular value decomposition, and 3Blue1Brown for the geometry of the determinant. Run `python3 script/linear-algebra-cards.test.py` for independently recomputed products, determinants, eigenvalues, steady states, projections, and least-squares fits. After building, run `node script/linear-algebra-cards.test.cjs` with jsdom for bilingual content, citations, navigation, and search, and `node script/linear-algebra-browser.test.cjs` for mobile/desktop, keyboard, search, and diagram checks. The browser test defaults to port 4077, accepts `KNOWLEDGE_BASE_URL`, and saves screenshots in `/tmp/linear-algebra-review`.

## Authoring new knowledge content

This section is the current workflow for future sessions. `AGENTS.md` and `CLAUDE.md` point here; the legacy architecture below the archived-system notice does not apply.

### Content and presentation contract

1. Search the catalog and shared chunk registry for the concept before authoring a definition. Reuse the existing canonical chunk when its meaning and recall target match. Locate the topic by its stable slash-separated `id` in both `_data/knowledge_catalog/en.json` and `es.json`. Expand its `chunks` array; do not edit archived notes or add HTML pages. Keep other topics intact. For a genuinely new topic, add matching bilingual catalog entries under the intended subject and update route-count tests as appropriate.
2. Write a concise description of what the discipline, subject, or topic covers. Use short, complete sentences, simple words, consistent terms, and one idea per sentence. Follow the descriptive-writing principles of [ASD-STE100](https://www.asd-ste100.org/assets/files/ASD-STE100_ISSUE9.pdf), with at most 25 words per sentence; apply the same clarity principles to Spanish without claiming formal STE compliance. Do not include learning instructions, study-path framing, promotional claims, or review dates in catalog descriptions. Keep source access dates in the reference metadata. Lay out the curriculum before writing exercises. Teach each technical term, symbol, convention, and method before using it. Add bridge cards where needed; do not assume another populated topic has already been studied.
3. An inline chunk has `id`, `type`, `question`, `answer`, `source_ids`, and `prerequisite_ids`. A shared placement has only `id`, `chunk_ref`, and `prerequisite_ids`; its referenced content provides the type, question, answer, and source IDs. An empty prerequisite array marks a foundation; otherwise list earlier card IDs from this same topic. The array order is the learning order. Validation rejects unknown, duplicate, self, and later references, but cannot detect an omitted conceptual prerequisite: review prompts **and answers** manually.
4. Types are `question`, `term` (also requires `term`), `cloze` (also requires `text` with exactly one `{{blank}}`), and `image` (also requires local `image` and meaningful `alt`). All types have an authored question heading and a hidden answer. There are no visible type labels. Content strings are plain text, not HTML or Markdown; formulas use readable Unicode. Do not introduce unrendered LaTeX.
5. Apply the formulation guidance above to every new topic. Ask for one definition, result, distinction, or inference at a time. State inputs, domains, indexing, replacement rules, or graph conventions needed to make the answer unambiguous. Avoid “here”, “the above”, or unspecified scenarios. References to a diagram or cloze must point to content inside that same card. Split multi-part questions and list-recall tasks; concise definitions may still include the conditions needed for accuracy. Review length in context rather than treating a word limit as proof of quality.
6. Keep the single-column shared layout, symmetric content bounds, topic search, keyboard-accessible disclosures, and numbered references. Do not add per-topic markup, sidebars, subject maps, standalone “concrete example” sections, or a “Using these notes” block. Examples belong in focused cards following their prerequisites. Answers stay closed when filtering; search may match their text but results must not reveal it.
7. English and Spanish must share card IDs, types, order, source IDs, and prerequisite IDs. Localize questions, explanations, terminology, and diagrams. Preserve code identifiers and formulas; where an example depends on language, verify each localized result independently. Never change existing IDs just to reorder or reword cards.

### Card interaction and typing practice

The question is the native disclosure control. Cards show a pointer and a border change on hover; there is no separate “Show answer” label. Clicking the question or card background toggles that card. Inputs and citation links do not toggle it. Enter and Space activate the question, and native question disclosures still work without JavaScript.

The control beside topic search has two global choices: show all answers or hide all answers. Its selected value stays fixed when individual cards are toggled. Changing the global choice applies to all cards, including search-filtered cards. Filtering preserves disclosure state and typed attempts.

`js/knowledge-cards.js` adds typing practice to sentence-length answers (at least three words ending in sentence punctuation), excluding cloze completions. Short results remain ordinary disclosures. Hidden answers accept free text without correctness hints. Revealing a card compares that attempt with the expected text, aligning missing and extra characters. Shown answers are typing guides: only matching prefixes advance. Case and accents matter; composed accents and keyboard equivalents of curly quotation marks are accepted. Input labels remain accessible but visually hidden. Both modes put the input in the same position, without an added input focus ring; the caret remains visible. Input fields stay in memory for the current page visit. On localhost, 127.0.0.1, and [::1], `js/knowledge-practice-history.js` also saves practice records to browser localStorage (`knowledge-practice-history-v1`). Records include topic, card, language, text, timestamps, elapsed time including pauses, and five-character-word WPM. Guided accuracy counts matching inserted characters over all inserted characters, including rejected errors; pastes count as input. Recall checks use aligned matching characters over matching, incorrect, and missing characters, not semantic grading. First input starts a run; input saves unfinished progress, completion finishes guided runs, and revealing an edited recall attempt records its check. Reopening an unchanged attempt does not duplicate it. Restart begins a fresh guided run. A small history icon on each card opens a right-hand dialog showing its latest 20 records, timestamps, duration, speed, accuracy, and attempted text. Escape closes the dialog and returns focus to the icon. Data never goes to a server or repository; browser profiles and ports have separate histories. Production hosts do not enable tracking. Blocked, full, or malformed storage reports a visible error without preventing practice.

Run `node script/knowledge-cards.test.cjs` with jsdom for interaction logic, and `node script/knowledge-cards.browser.cjs` against the local preview (port 4079 by default) for bilingual mobile/desktop, keyboard, input position, dark mode, and no-JavaScript checks. Screenshots stay in `/tmp/knowledge-cards-review`.

### Shared definitions and review identity

Shared definitions are authored once per language in `_data/knowledge_chunks/en.json` and `es.json`. Topic placements keep their existing IDs, anchors, order, and earlier same-topic prerequisites. For example, `{ "id": "overfitting", "chunk_ref": "ml-overfitting", "prerequisite_ids": ["generalization"] }` uses the same definition in several topics. Review prerequisite meaning at each placement: a shared answer must not introduce unexplained notation from another topic.

The build resolves references into `knowledge_resolved_catalog`; authored catalogs remain unmodified. Global and scoped search deduplicate matching cards by canonical identity after applying the scope and query. Each topic retains its local presentation. Local practice history uses canonical identity plus language, and recognizes legacy topic/card records through derived placement aliases. History remains local-only; English and Spanish attempts remain separate.

Validation rejects missing references, local prose overrides, repeated shared cards within a topic, bilingual reference/source/type drift, unused registry entries, and independently authored identical questions. Semantic duplicates still require editorial review. Keep genuinely different senses (program state versus political state, for example), specialized concepts, notation questions, and distinct worked problems separate. Do not merge by term spelling alone.

The consolidation shares definitions across logic, mathematics, computation, data structures, reasoning, security, distributed systems, and AI. The arithmetic mean is shared; its formerly combined weighted-mean definition is now a separate prerequisite card. Existing examples and diagrams remain in their topic sequences.

Run `ruby script/shared-knowledge.test.rb` and `node script/shared-knowledge.test.cjs` in addition to the normal checks. Substantive Python and JavaScript tests read resolved content through the same Ruby resolver as the build. Built-page tests accept `KNOWLEDGE_SITE_DIR` for a fresh build destination.

### Sources and visuals

Read supporting open sources before attaching a citation. Use specific sections for the actual claim, not merely a related bibliography. Reuse an existing source ID for the same section/URL instead of creating a duplicate or overwriting its more precise locator. Add source records to `_data/knowledge_sources.yml` (currently JSON with a leading comment), Spanish metadata to `_data/knowledge_sources_localized/es.json`, and `citation:ID:title` / `citation:ID:locator` strings to `_data/site_copy/extra_es.json`. Include author, work, publisher, locator, URL, and an honest access date. Stable textbook editions are suitable; version or date changing facts. Keep citations with the hidden answer and full references below the page.

Author original exercises and SVG diagrams. English assets use `/img/knowledge/`; Spanish assets use `/img/es/knowledge/`. Supply explicit SVG dimensions and viewBox, legible text, and alt text that conveys the exercise without adding the hidden conclusion. The base layout localizes English image paths, so check the **rendered** Spanish URLs as well as source file existence. The shared include and layout already handle each chunk type.

### Verification and delivery

Run checks from the repository root. Use an existing jsdom installation or install it into a temporary dependency directory and set `NODE_PATH` to that directory’s `node_modules`; do not assume a previous session’s `/tmp` installation persists. Playwright is a project development dependency.

```sh
ruby script/knowledge-chunks.test.rb
python3 script/discrete-cards.test.py  # substitute the relevant topic check
bundle exec jekyll build --config _config.yml,_config.local.yml
node script/discrete-cards.test.cjs   # requires jsdom; substitute the relevant topic
node script/knowledge-search.test.cjs
git diff --check
```

After changing Jekyll exclusions, restart any development server that loaded the old configuration. To avoid stale output during an exclusion check, build to a fresh `--destination` and pass that path as `KNOWLEDGE_SITE_DIR` to `script/discrete-cards.test.cjs`.

For a new substantial curriculum, add meaningful checks modeled on the discrete/computation topic tests: independently calculate worked answers; verify bilingual parity, explicit prerequisite order, source coverage, one blank per cloze, rendered headings and order, closed disclosures, numbered citations, localized image paths, and search/reset behavior. Do not merely compare answers with a duplicate list of authored answers. Inspect diagrams and the page at mobile and desktop widths; test keyboard disclosure controls. Keep checks focused on changed behavior. Review the diff to ensure unrelated topics and user work are preserved. Report content coverage and actual validation, and commit or deploy only when requested.

## Interdisciplinary collection

This is an editorial selection of established fields with breadth across all six discipline families, not an objective ranking or exhaustive list. It contains 18 field records plus the existing Artificial Intelligence subject through `collection_ids`. Members keep their canonical IDs and URLs. Fields record their contributing subjects in `related_ids`; those connections are validated by the catalog tests. Collection grids are alphabetical. No archived lessons are republished.

Selection context reviewed 5 December 2026:

- [NSF: interdisciplinary research](https://www.nsf.gov/funding/learn/research-types/learn-about-interdisciplinary-research) — integrating disciplinary knowledge and methods.
- [NSF: robotics](https://www.nsf.gov/focus-areas/robotics) — engineering and computing.
- [NSF: understanding the brain](https://www.nsf.gov/focus-areas/brain) — biological, computational, and physical approaches.
- [WHO: social determinants of health](https://www.who.int/news-room/fact-sheets/detail/social-determinants-of-health) — health's connections to social conditions and policy.
- [Stanford: Science, Technology, and Society](https://bulletin.stanford.edu/programs/undergraduate/science-technology-and-society) — integration of humanities, social sciences, natural sciences, and engineering.
- [NEH: digital humanities institutes](https://www.neh.gov/sites/default/files/IATDH%20NOFO%202025%20-%20021025_0.pdf) — humanities research and technical methods.

These sources inform the selection; none establishes a universal ranking of important fields.

---

The following describes the archived system, not the active index.

# Knowledge system: structure and organization rules

This document describes the `/knowledge/` system and the rules for maintaining it.
It is based on the repository's taxonomy, page layouts, generator, and authored
notes, reviewed on 2026-11-25. It documents organization and implementation;
it is not a factual audit of every topic's claims or sources.

## Purpose and organizing model

The knowledge base is a working map for study. It combines a filing hierarchy
with an ordered learning path and prerequisite links:

```text
Knowledge landing page
└── Discipline
    └── Optional nested group (for example, Engineering)
        └── Subdiscipline (ordered learning path)
            └── Topic (canonical notes and practice)
                └── Optional child learning paths (worked study pages)
```

Every topic has one home. Within a subdiscipline, topic order expresses what to
learn first. Across subdisciplines, explicit prerequisites connect related
knowledge without duplicating its explanation. Together these sequences and
links form a directed graph that must remain free of prerequisite cycles.

The current map contains 253 canonical pages: one landing page, six disciplines, one nested
group, 34 subdiscipline learning paths, 190 topics, and 21 child learning paths (15 algorithms and six systems thinking approaches). Every topic has notes; depth varies from short
introductions to longer explanations and exercises. Neither the map nor an
individual page claims exhaustive coverage. Counts below are a dated snapshot;
the landing page computes its counts from the taxonomy.

## Current taxonomy

| Discipline | Subdisciplines, in current display order | Topics |
| --- | --- | ---: |
| Formal Sciences | Mathematics; Logic; Computer Science; Statistics & Probability; Systems & Information Theory | 29 |
| Natural Sciences | Physics; Chemistry; Biology; Earth & Environmental Science; Astronomy & Space Science | 30 |
| Social Sciences | Economics; Psychology; Sociology; Political Science; Anthropology & Geography | 31 |
| Humanities | Philosophy; History; Linguistics & Languages; Literature; Arts & Music | 33 |
| Applied Sciences | Engineering (Engineering Foundations; Mechanical; Electrical; Civil; Chemical; Software Engineering); Artificial Intelligence & Machine Learning; Medicine & Health Sciences; Agriculture & Food Systems | 34 |
| Professional Disciplines | Business & Management; Law; Education & Pedagogy; Public Policy & Administration; Design | 33 |

Engineering is a group under Applied Sciences, with five engineering branches
and a shared Engineering Foundations path. Mechanical Engineering holds mechanics
and thermodynamics; Electrical Engineering holds circuits and control systems.
Civil and Chemical Engineering link to shared mechanics and thermodynamics
through prerequisites instead of duplicating those notes.

Discipline and subdiscipline order controls presentation. Only the topic sequence
within each subdiscipline creates implicit prerequisite edges.

## Page types and navigation

| Page | Source and public URL | Responsibility |
| --- | --- | --- |
| Landing | `knowledge/index.html` → `/knowledge/` | Show the discipline map first, explain how to study the notes, then surface shared foundations. |
| Discipline | `knowledge/<discipline>/index.html` → `/knowledge/<discipline>/` | Define the field, give an example and core recall items, show subdisciplines with ordered topic lists, and link to other disciplines. |
| Subdiscipline | `knowledge/<discipline>/<subdiscipline>/index.html` → `/knowledge/<discipline>/<subdiscipline>/` | Introduce the field, example, terminology, core questions, sources and overview review date; then present the numbered learning path and sibling subdisciplines. |
| Topic | `knowledge/<discipline>/<subdiscipline>/<topic>.html` → `/knowledge/<discipline>/<subdiscipline>/<topic>/` | Present notes and practice, position in the sequence, previous/next navigation, prerequisites, and explicit dependents. |

Container nodes may nest through `subdisciplines`; leaf learning paths contain
`topics`. Generated `discipline` front matter holds the full container path
(for example, `applied-sciences/engineering`). URLs and topic references include
every ancestor. Shared templates resolve those paths and traverse nested groups
for counts, breadcrumbs, prerequisites, and reverse dependencies.

Breadcrumbs lead back through the hierarchy. A topic's “Before this” section
contains the previous topic, if any, plus its explicit prerequisites. “Relied on
by” is computed from other topics' `requires` lists; it does not enumerate all
transitive dependencies or implicit later steps.

The landing page's shared foundations are a curated view of existing topics,
not another filing level. Each entry has a canonical reference and a note
explaining its importance. Its dependent subdiscipline names are computed from
explicit prerequisite links, deduplicated, and sorted.

## Sources of truth and file ownership

| File or location | Owns |
| --- | --- |
| `_data/knowledge.yml` | Canonical taxonomy, ordering, English overview content, and prerequisites. |
| `_data/knowledge_content/en/*.json` | All 190 English topic notes and 21 child learning paths, as typed content blocks. |
| `_data/knowledge_content/es/*.json` | Complete Spanish translations, with source revisions and matching block IDs. |
| `_data/knowledge_content/<locale>/index.json` | Localized landing-page metadata. |
| `_data/knowledge_ui/<locale>.json` | Shared headings, navigation, landing-page copy, and review controls/status messages. |
| `_data/knowledge_translations/es.json` | Spanish taxonomy text overrides keyed by canonical reference; never a second hierarchy. |
| `_data/knowledge_foundations.yml`, `_data/knowledge_sources.yml` | Curated foundation notes and shared citation records. |
| `script/templates/knowledge-block-types.json`, `knowledge-block.erb` | Shared semantic HTML rendering for content blocks. |
| `script/templates/knowledge-index.html` | Landing-page structure, using localized copy. |
| `script/lib/knowledge_content.rb` | Content loading, schema validation, translation checks, and block rendering. |
| `script/knowledge.rb` | Validates the graph and generates complete page sources, locale routes, and resolved taxonomy data. |
| `_layouts/`, `_includes/knowledge_*.html` | Shared page layouts, navigation, citations, and locale controls. |
| `knowledge/**/*.html`, `es/knowledge/**/*.html` | **Generated output. Do not author content here.** |
| `_data/knowledge_localized/`, `_data/knowledge_routes.json` | Generated locale data. Do not edit manually. |

The generator now owns entire generated pages, including their bodies. It no
longer preserves hand-edited HTML. Edit the JSON/YAML sources, run `just knowledge`,
and commit both sources and generated files. GitHub Pages can then use its normal
Jekyll build without custom plugins. Never edit `_site/` as a source of content.

### Authoring and translation

English and Spanish cover every published knowledge page and the main website.
`_data/languages.yml` is the language registry used by the navigation dropdown and
generators. The dropdown sits beside the theme control and switches to the same
page, retaining query parameters and anchors. English uses `/`; Spanish uses `/es/`.

Most Spanish knowledge text is machine-translated using Helsinki-NLP/opus-mt-en-es
and still needs editorial review. Machine-generated topic documents record this
provenance explicitly. Structural validation and source hashes do not certify
translation quality or factual accuracy.

A document ID uses its canonical reference with `/` replaced by `__`. Each
block has an immutable `id` and a semantic `type`, such as `paragraph`, `concept`,
`recall_item`, `question`, `answer`, or `solution`. Keep existing block IDs when
reordering or editing; assign a new unique ID when adding a block. For example:

```json
{
  "id": "humanities__arts-and-music__music-fundamentals",
  "locale": "en",
  "blocks": [
    {"id": "introduction", "type": "paragraph", "content": "An explanation."},
    {"id": "questions", "type": "recall", "blocks": [
      {"id": "pulse", "type": "recall_item", "blocks": [
        {"id": "pulse_question", "type": "question", "content": "What coordinates musical time?"},
        {"id": "pulse_answer", "type": "answer", "content": "A common pulse. {% include knowledge_citation.html %}"}
      ]}
    ]}
  ]
}
```

This abbreviated schema example is not a complete topic. Keep the orientation,
subject map, concepts, and sources sections required by the validator. The citation
include without references preserves an unresolved citation; it is not evidence.

`blocks` contain ordered child blocks; `content` contains rich inline text.
Inline mathematical HTML, links, existing anchor IDs, and Liquid citation or code
highlight directives remain supported. `attributes` preserve accessibility and
specialized diagrams. `rich_media` is an escape hatch for custom media such as SVG,
not the default way to author paragraphs or concepts. Common HTML classes belong
to the shared block-type template, not individual content files.

To translate a topic:

1. Copy its English JSON into `knowledge_content/es/`, preserving document and
   block IDs, block types/order, citations, code, and link destinations.
2. Set `locale` to `es` and translate all reader-facing text, including alt text.
3. Add its translated title and summary to `knowledge_translations/es.json`.
4. Set `source_revision` to the SHA-256 of the English JSON **after reviewing the
   translation against that revision**. Obtain it with
   `ruby script/knowledge.rb --source-revision <canonical-reference>`.
5. Run `just knowledge` and `ruby script/knowledge.rb --check`, then build and
   inspect both language versions. A changed English document makes its Spanish
   translation stale and blocks generation until it is reconciled.

To publish a translated discipline or subdiscipline, supply all its overview
fields (`title`, `summary`, `definition`, `overview`, `example`, `terms`, `core`,
and `sources` when present) in `knowledge_translations/es.json`. Preserve each
term/core citation ID. Add `_publication: {"source_revision": "<hash>"}` using the
same `--source-revision` command for that overview reference. Partial text
overrides localize navigation labels but do not publish incomplete overview pages.

English URLs remain `/knowledge/.../`; published Spanish equivalents use
`/es/knowledge/.../`. Language controls and `hreflang` links list only real pages.
The prerequisite graph and topic sequence remain shared across languages.
Review history remains keyed by page URL, so Spanish and English practice do not
share schedules. Existing English card IDs retain their content-based behavior.

Validation checks structure and translation freshness, not translation accuracy
or factual support. A matching revision identifies the source version used for the translation; it
does not imply human editorial approval.

### Data fields

- A discipline has `slug`, `title`, `summary`, `definition`, `overview`, `example`, `terms`, `core`,
  and `subdisciplines`.
- A subdiscipline has `slug`, `title`, `summary`, `definition`, `overview`, `example`,
  `terms`, `core`, `sources`, `reviewed`, and ordered `topics`.
- A term has `term` and `def`; a core item has `q` and `a`; a source has `title`
  and `url`. The overview's `reviewed` value is an ISO date (`YYYY-MM-DD`).
- A topic has `slug`, `title`, `summary`, and optionally `requires`.
- A topic may also have ordered `learning_paths`, each with `slug`, `title`,
  `summary`, and `category`. These generate child pages at
  `knowledge/<topic-reference>/<child>.html`, rendered by `learning_path.html`.
  Their order suggests a study sequence; it does not add prerequisite graph
  edges or change the existing topic and subdiscipline counts. Child paths are
  reached through their parent topic and have breadcrumbs and previous/next links.
  The generator renders their JSON bodies and checks metadata, content,
  source headings, and page drift just as it does for topic notes.
- A foundation has `ref` and `note`.

References use `discipline/subdiscipline/topic`, without `/knowledge/`, a leading
slash, or a file extension. For example:
`formal-sciences/mathematics/linear-algebra`.

## Core organization rules

1. **File each topic once.** Choose the subdiscipline that owns its central
   subject. Other fields link to that canonical page. Add applications and
   context where useful without creating competing copies of the same topic.
2. **Treat topic order as curriculum.** Place prerequisites before the topics
   that use them. Each topic implicitly depends on the previous step and,
   transitively, the earlier path. Do not alphabetize a learning path.
3. **Use `requires` only outside the current subdiscipline.** A prerequisite
   may be in another subdiscipline of the same discipline. Within one
   subdiscipline, express dependencies through order instead.
4. **Declare each external dependency on the topic that needs it.** Reverse
   links and foundation dependents are derived; never maintain parallel lists.
   Use prerequisites for knowledge needed to understand the page, rather than
   as a general “related reading” list.
5. **Keep references valid and the combined graph acyclic.** Reordering topics
   can introduce a cycle even when no explicit prerequisite changes.
6. **Teach before testing.** Give a plain definition and explain how the subject
   fits together, introduce unfamiliar terms, then exercise them in core questions.
   Opening explanations should not depend on unexplained jargon.
   Spell out acronyms and initialisms when introducing or defining them. An
   acronym's glossary answer must include the full term, not only its function:
   for example, “DNA” means “deoxyribonucleic acid — a molecule that stores
   inherited information in its sequence.”
7. **Test one fact or relationship at a time.** Use the shortest correct answer
   while retaining necessary assumptions and qualifications in the question.
   Split set-recall and multipart prompts. Use `[…]` for a single-gap cloze.
   Glossaries teach terms; core items exercise their use.
8. **Preserve explanations and reasoning.** Short recall answers supplement
   understanding. Keep contextual prose, worked examples, and derivation steps
   on the reading page. A worked review step should test one inference.
9. **Keep evidence with each claim.** Every recall answer and worked solution
   needs an explicit supporting reference before it can enter review. Explanatory
   prose needs references too; a page bibliography is only further reading.
   The overview review date does not certify every topic or linked source.
   Check scope and dates when revising changeable claims.
10. **Keep structure in data and presentation in shared templates.** Generate
    pages from JSON content blocks and locale data. Let layouts supply the page
    heading, summary, sequence, and prerequisite navigation. Preserve semantic
    markup and the shared alignment of knowledge pages.

## Topic note conventions

Author note bodies as typed JSON blocks; `section_heading` renders an `<h2>`
and the layout owns the `<h1>`. Existing longer treatments commonly use an orientation (“The whole,
before the parts”), core concepts, worked problems, and sources. Introductory
notes use a smaller set of definitions, focused recall questions, an example
with collapsible reasoning, and further reading. Section names can fit the
subject, subject to the validator's sources-heading requirement below.

All canonical pages use the same teaching order:

1. **The whole, before the parts** introduces the subject, purpose, and relationships,
   with a map of related subjects before detailed study.
2. **Terminology**, then **Core questions**, appear on overview pages. Topic and
   child pages use **Terminology and core concepts**, teaching terms in context
   before recall or practice instead of duplicating the explanation in a glossary.
3. **Learning path** provides the ordered topics, study stages, or continuation
   through the parent subject. Discipline pages offer **Learning paths** because
   their branches are choices, not an implied prerequisite sequence.

The shared `knowledge_overview.html` include renders all 41 discipline, group,
and subdiscipline overviews from the taxonomy. Their `overview` field explains
how the subjects relate; the map links come from the same taxonomy as the
learning path. Topic and child bodies include `knowledge_topic_map.html` after
orientation prose and before concepts. Child paths include
`knowledge_study_sequence.html` after their introductory concepts.

Keep existing heading IDs for deep links. Preserve worked examples, sources,
and recall markup. Consistency does not require every page to be the same length
or every topic to acquire a redundant glossary or a new exercise.

Preserve these semantic structures when editing:

- Terminology: `dl.term-list`, with `.term` entries containing `dt` and `dd`.
- Recall items: `dl.item-list`, with `.item` entries containing a question in
  `dt` and its answer in `dd`.
- Concepts: `.concept-list`, `.concept`, `.concept-title`, and explanatory
  `.concept-claim` paragraphs where the longer format is used.
- Worked problems: `.problem-list`, `.problem`, `.problem-ask`, and ordered
  reasoning inside `details.problem-steps`.
- Sources: a sources heading followed by `.source-list`.

These classes support presentation and review extraction. Keep mathematical
markup intact. The checker currently recognizes exactly `<h2>Sources</h2>` or
`<h2>Sources and further reading</h2>` for a topic's sources section.

For syntax-highlighted Python in a JSON content field, use Jekyll's `{% highlight python %}`
and `{% endhighlight %}` tags around raw Python (do not HTML-escape the code).
Wrap the block in `<div class="code-example" tabindex="0" role="region"
aria-label="Python implementation of …">` for keyboard scrolling and a descriptive
label. Rouge generates token spans during the build; the shared stylesheet supplies
light and dark theme colors. A `language-python` class alone does not highlight code.
The built-site navigation checks verify that every algorithm's highlighted output
preserves the executable source and includes syntax tokens.

## Review mode

Review mode is available on knowledge pages with a discipline and authored
review items, including child learning paths. Cards follow rendered reading order:
terminology, authored recall items, and individual worked steps. A worked step
uses the problem and preceding step as cues. Explanatory paragraphs are not
automatically turned into cards. Each card retains its originating concept,
worked problem, or heading-delimited passage. The right-hand Details sidebar opens
with review and follows the current card; explicit recall answers and worked
solutions remain omitted from that sidebar. Hide closes it for unaided recall.
On small screens, details appear below the card.

While reading, every authored recall item is itself a control: its prompt is a
button, and activating it opens that item’s card in a sidebar panel that runs
full height from below the site header (on small screens it docks to the bottom).
Items with no prompt of their own — worked examples and worked steps — get a
“Review this item” button instead. Hover and focus alone never open the panel.
The panel carries the same detail as a card in review mode: kind and heading
trail, the prompt, its cues, Reveal, the four performance grades, the card’s
schedule, the related passage with its own review state, the context link, and
sources. Clicking the open prompt again, Close, or Escape dismisses it and
returns focus. The context link returns to the original passage. Copies omit IDs
to avoid conflicting with the original document. Each item’s inline-start marker
shows whether it is new, due, or scheduled; the panel always states the schedule
in words as well.

References are attached to each recall answer or complete worked solution using
`knowledge_citation.html`. Only items with explicit references enter local review.
A missing or unresolved reference excludes the item, including from the individual
item panel. Page reading lists do not qualify an item. A worked solution's method
references apply to its individual steps; they support the rules used, not a claim
that the source authored the example. Citations remain visible in production even
though review and usage tracking remain local-only.

The card's sources show its own references, never references borrowed from another
answer in the same concept. Citation text is excluded from the recall answer and
card identity, so changing a source label does not reset learning history.

Answers start hidden, including on revisits. Reveal and skip record nothing; a
grade does. After revealing, grade the card Again, Hard, Good, or Easy — by
button or with keys 1–4 in review mode — and the card is scheduled by SM-2.
Grades map onto SuperMemo’s quality scale (2, 3, 4, 5). A pass advances the
repetition count, with intervals of one day, then six, then the previous
interval times the ease factor; the ease factor moves with the grade and never
drops below 1.3, so Hard carries its own penalty without a separate interval
multiplier. Again is a lapse: it clears the repetition count, lowers the ease by
0.2, counts a lapse, and makes the card due immediately.

A versioned, page-specific localStorage record tracks last-reviewed time, review
count, last grade, ease, repetitions, interval, lapse count, and due date.
Records written by the earlier format (last-reviewed time and count only) are
read and migrated as one passing grade. Content-based card identity preserves
history on reordering and starts fresh when card content changes. A passage
reports the most recent review among its own items, how many of them have been
reviewed, and how many are due. The launch controls offer three queues: due
(new cards plus anything past its due date), the whole page, and unreviewed
only. There is no sync across devices. Clearing browser data removes history;
storage failure leaves review usable for the current visit.

## Maintenance workflow

### Whole-before-parts review

Review every discipline, subdiscipline, topic, and child learning path. The
252 interior pages use comparable opening depth; the landing page is a directory
and has its own introduction.

1. Aim for roughly 60–120 English words before the Subject guide. Spanish
   translations may use up to 140 words to express the same content naturally.
   For overview pages, count the definition and overview together. Do not count
   navigation, citations, or terminology toward the introduction.
2. Explain what the subject studies, its central relationship or task, and how
   the upcoming parts contribute to understanding the whole. Use subject-specific
   connections rather than repeating a generic study instruction to fill space.
3. Keep the opening to one or two focused paragraphs. Introduce technical labels
   where they are taught. Do not add standalone “A concrete example” blocks;
   detailed examples and worked problems belong with the concepts they explain.
4. Preserve the detailed explanations, sources, and validated worked problems
   when editing an opening. Keep translations structurally aligned with their
   English source and update their source revisions after review.
5. Run the taxonomy check, content tests, build, and rendered navigation tests.
   The content tests check opening lengths across both languages; navigation
   tests check reading order and map links. These checks cannot establish the
   coherence or factual accuracy of the explanation, which require editorial review.

### References are part of the content

Site descriptions, navigation, and illustrative introductions that explain how
this knowledge base is organized do not need external citations. Check them
against the current site. The landing-page introduction helps readers navigate
the subjects and learning paths.
The knowledge landing page is a site guide throughout: its subject summaries,
counts, navigation terminology, study instructions, and foundation listings
do not display pending citation markers. Keep direct source links where useful,
such as the attribution for the study instructions. Citation checks for teaching
content apply to the discipline and topic pages.

Every factual explanation, definition, recall answer, and worked solution needs a
specific supporting reference. References are not an audit log. Keep the source
with the content, and keep reusable bibliographic details in
`_data/knowledge_sources.yml` (JSON syntax, valid YAML).

Every discipline, group, and subject-area overview must have a specific reference
attached to at least one teaching item; the taxonomy checker enforces this minimum
so no branch has only a general reading list. This minimum is not full coverage:
each remaining claim still needs its own check and citation.

A source record has an ID, title, author, work, publisher, URL, section/page locator,
and access date. Link to a public educational section where possible. Read the
source and check the entire claim, including assumptions, before attaching it;
an existing book title or related subject is not evidence for an individual claim.
An access date says when the source was consulted, not when the content became true.

In JSON rich text, append `{% include knowledge_citation.html refs="source-id" %}` to the
answer (`dd`) or explanatory paragraph. Multiple IDs are comma-separated. For a
worked solution, put the include in a `p.problem-reference` inside its `details`,
using `kind="method"`; check every step against the referenced rules and the stated
assumptions. Overview data supports `definition_refs`, `overview_refs`,
`example_refs`, `summary_refs`, and `refs` on each terminology/core item.

The shared base layout renders explicit citations as numbered inline links, such
as `[1]`, and appends a References section containing the source details. Sources
are numbered in first-use order after the complete page is assembled; repeated
IDs reuse the same number and bibliography entry. These are static HTML anchors,
so they work without JavaScript. Existing source lists remain further reading.

Until specific support has been checked, use the include without `refs`. It records
an empty, hidden status marker and excludes the affected answer/solution from memorization.
Missing-reference labels are not shown on the site. Actual references remain visible.
Do not assign an unrelated reference to clear the internal status. Existing general source
lists remain further reading. Full sourcing of
the existing knowledge base is unfinished. Do not describe pending markers
as completed citations or treat structural coverage as factual verification.

Run `NODE_PATH=/path/to/node_modules node script/knowledge-citations.test.cjs`
after building (jsdom 26). For a production build in `_site-production`, append
`--production _site-production` to also enforce the absence of review controls and
tracking code. This checks registry links and explicit citation status
on answers, solutions, and teaching prose. Add `--strict` to require zero pending
markers; that check intentionally fails until sourcing is complete. It reports to
the terminal and creates no audit log. These checks cannot establish whether a
source actually supports a claim: that requires reading and editorial review.

### Worked-problem validation

Keep a worked problem only when its answer and every reasoning step can be
independently checked within its stated model, or supported by a specific public
educational resource. Check the prompt's assumptions, units, arithmetic, intermediate
steps, and concluding claims. A correct numerical answer does not rescue an
unsupported diagnosis, causal explanation, or recommendation appended to it.
Interpretations and possible mechanisms must be identified as such; do not present
them as uniquely determined proofs. A general reading-list link alone is not
validation of a particular solution.

The 2026-12-04 audit covered all 657 `details.problem-steps` blocks then present
across 211 source pages, including short “Show the reasoning” examples. It removed
293 complete exercises and retained 364. Removed content remains recoverable in Git.

Retained exercises received an editorial review, not a formal proof certificate.
Method references added beside solutions support the method; they do not claim
the authored exercise was copied from that source. Some removals identify concrete
errors; others record that the full explanation was not sufficiently validated.
This audit does not certify the surrounding topic prose, glossary, or recall items.

### Add or revise content

1. Choose the canonical home and learning position. Edit
   `_data/knowledge.yml` for structural or overview changes, including external
   prerequisites. Edit foundations only when the curated landing view needs it.
2. Create or update the matching English JSON content document under
   `_data/knowledge_content/en/`. Include orientation, concepts, recall items,
   examples where appropriate, and sources. Update an overview's review date
   only when that overview is actually reviewed.
3. Reconcile any Spanish translation and its source revision, then run
   `ruby script/knowledge.rb` (or `just knowledge`). The generator replaces
   complete HTML pages from the data and shared templates.
4. Run `ruby script/knowledge.rb --check` (or `just knowledge-check`), then
   `bundle exec jekyll build` (or `just build`). Inspect the changed pages for
   reading order, navigation, terminology, and usable layout.
5. After navigation changes, run `python3 script/knowledge-navigation.test.py`
   against the built site to check nested breadcrumbs, references, and redirects.
6. For review-interface or card-extraction changes, run
   `NODE_PATH=/path/to/node_modules node script/knowledge-review.test.cjs`
   with jsdom 26 available. Also check native dialog layout and keyboard focus
   in a browser; the DOM checks do not cover those behaviors.
7. For algorithm learning path examples, run
   `python3 script/algorithm-examples.test.py`. It executes the authored Python
   snippets and checks sorting, graph, and optimization results against independent
   small-input references, including cycles and unreachable states.

### Move, rename, or remove a topic

A slug is part of both the reference and public URL. Move the authored JSON
record and update its document ID, translations, source revision, taxonomy
references, foundation references, and inline links together. Add old-to-new
paths in `_data/knowledge_redirects.yml` to preserve English public URLs.

The generator deletes obsolete generated HTML pages, including obsolete Spanish
routes; it never deletes authored JSON content. Run `--check` to inspect drift
before regenerating. The landing page is generated from its shared template.

### What validation does and does not prove

The taxonomy checker validates reference resolution, duplicate topic references,
cross-subdiscipline use of `requires`, cycles including sequential edges,
required overview fields, and generated-page drift. It checks subdiscipline
source URL syntax and review-date format. In check mode it also checks topic
body presence and the recognized sources heading.

For subdiscipline glossaries, term names are limited to 40 characters and
definitions to 110. Core questions are limited to 110 characters and answers
to 80. Additional heuristics reject prose-like definitions or answers and
set-style questions. These limits are implemented for subdiscipline overview
items; they are not a comprehensive validator for every authored topic card.

Passing checks does not establish factual correctness, source quality or
availability, glossary completeness, or whether a question tests exactly one
idea. Those remain editorial responsibilities. At this review, all 190 topics
passed the taxonomy check and generated front matter was in sync.

Root-level development documents, including this one, must be listed in
`exclude` in `_config.yml` so Jekyll neither publishes them nor interprets their
examples as Liquid templates.
