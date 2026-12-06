# Website translations

The site currently publishes English and Spanish. The language select beside the
theme toggle comes from `_data/languages.yml`. Selecting a language opens the same
page in that language and keeps its query string and anchor. Navigation stays in
the selected language. No browser translation service is required.

## Sources and generation

- `_data/knowledge.yml`: shared taxonomy, relationships, and English overviews.
- `_data/knowledge_content/<locale>/*.json`: structured article bodies.
- `_data/knowledge_translations/<locale>.json`: translated taxonomy and overviews.
- `_data/knowledge_foundation_translations/<locale>.json`: foundation descriptions.
- `_data/knowledge_ui/<locale>.json`: knowledge and navigation interface labels.
- `_data/site_copy/<locale>.json`: shared website prose and labels.
- `_data/site_copy/extra_<locale>.json`: diagram text, image descriptions, and citation labels.
- `_data/site_pages/<locale>.json`: ordinary page titles and descriptions.
- `_data/resume_localized/<locale>.json`, `_data/projects_localized/<locale>.json`: translated résumé and project descriptions.

Run `just knowledge` after editing sources. It runs both generators and updates
localized HTML, diagrams, and route indexes. Commit the generated files with their
sources so GitHub Pages can build with standard Jekyll. `just knowledge-check`
rejects missing routes and stale generated output. `npm run resume` regenerates
PDF and text downloads for every language.

## Naming website copy keys

Website copy uses stable, semantic `snake_case` keys with a page or component
prefix, for example `work_ai_lam_description`, `about_heading`, and
`resume_download_pdf`. Shared actions and organization names use `action_` and
`organization_` prefixes. Keep a key when its wording changes; rename it only when
its meaning or purpose changes. Do not derive keys from hashes or English text.
Use separate keys when identical wording has different translation contexts.

Templates read these keys directly, for example
`{{ site_copy.work_ai_lam_description }}`. This is the site's existing Jekyll
localization system; it does not require a JavaScript translation runtime.
Add each key to every locale dictionary and update any reviewed overrides when
renaming. Prefer complete messages for new copy so translators can reorder words;
existing fragments around links remain unchanged by this key migration.

Run `just translations-check` to check locale parity, nonempty strings, semantic
key format, reviewed override keys, and template references. The ordinary page
generator also runs this validation. Edit canonical templates and run
`ruby script/site.rb` to regenerate ordinary localized pages.

## Adding a language

1. Add its code, native name, and `/<code>` prefix to `_data/languages.yml`.
2. Supply all of the corresponding source datasets listed above. Preserve block
   IDs, relationships, citation references, URLs, mathematical notation, and code.
3. Record the matching English source revisions as described in `KNOWLEDGE.md`.
4. Run `just knowledge`, build, and run the localization checks. The generator
   requires a complete route map; incomplete languages cannot silently fall back
   to English. The select gains the new option automatically.
5. Review desktop/mobile layouts and regenerate résumé downloads.

## Translation quality and optional tooling

Most Spanish knowledge content was generated locally with the
[Helsinki-NLP English–Spanish model](https://huggingface.co/Helsinki-NLP/opus-mt-en-es).
It is a translation draft and still needs editorial review. Machine-generated
article JSON records `translation_method` and `translation_model`. Revision hashes
identify the source text used; they do not certify human review or factual accuracy.

Building and serving never run a translator or download a model. To prepare new
Spanish drafts, optionally install `script/translation-requirements.txt` in a
separate Python environment, obtain the model and tokenizer, and convert the model
to CTranslate2 int8 format. Then run:

```sh
python script/translate_site.py --model-dir /path/to/ct2-model \
  --tokenizer-dir /path/to/tokenizer --cache /path/to/translations.json --write
```

The tool caches translations, protects code and markup, and stops if a new
translation changes numerical notation. Review and correct that cache entry
before retrying. Keep the cache outside the repository. Reviewed site copy
in `_data/site_copy/reviewed_es.json` overrides automatic drafts. Existing résumé
and project translations are never overwritten. Previously authored article
translations are preserved; stale overviews require reconciliation before a rerun.
Review the diff before accepting regenerated machine drafts.
