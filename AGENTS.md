# Repository guidance for coding agents

This is a bilingual Jekyll website. Read `CLAUDE.md` for site architecture and build conventions. For any knowledge-content task, first read the **active** sections at the top of `KNOWLEDGE.md`, especially “Authoring new knowledge content”. The material below its archived-system notice is historical, not an implementation guide.

## Knowledge content: required workflow

- Author the requested topic in `_data/knowledge_catalog/en.json` and `es.json`. The hierarchy is discipline → optional group → subject → topic → ordered cards. Do not create individual topic HTML files or edit `_site/`.
- Reuse canonical definitions from `_data/knowledge_chunks/en.json` and `es.json` using `chunk_ref` placements with local IDs and prerequisites. Search for the concept before creating another definition; shared placements cannot override its prose or sources.
- Use the shared topic layout and chunk include. Cards form one searchable column; every card has an explicit question and its answer is hidden by default. Keep the shared search and numbered references.
- Introduce vocabulary, notation, and methods before questions that use them. Declare `prerequisite_ids` on every new card, listing earlier cards in the same topic; use `[]` for foundations. Review semantic prerequisites as well as running the validator.
- Apply the SuperMemo formulation guidance linked in `KNOWLEDGE.md`: one focused recall target, a short correct answer, and enough context to understand a card on its own. Avoid vague prompts such as “What does a list represent here?” Prefer “What is a list in computation?” Do not narrow the field to programming without a reason.
- Give each card specific, verified `source_ids`. Read supporting open sources; author original examples and diagrams. Update the source registry, Spanish source metadata, and translated citation copy together.
- Preserve existing IDs and anchors. Match IDs, types, order, sources, and prerequisites across English and Spanish. Translate prose and diagram labels accurately; preserve mathematical meaning and code identifiers.
- Run content validation, the topic's substantive example checks, a Jekyll build, and built-page/search tests. Inspect newly added diagrams in both languages and check mobile layout and keyboard disclosure controls. Report what was actually verified.

The legacy `_data/knowledge_content/`, `_data/knowledge.yml`, `script/knowledge.rb`, and `just knowledge-check` belong to the archived system. `just knowledge` is paused. Do not use them to publish new cards or restore the removed topic sidebars, subject maps, or standalone example sections.

Root-level development documentation must be excluded in `_config.yml`. Preserve unrelated work in the shared checkout. Commit only the authorized scope; a content request alone does not request a commit or deployment.
