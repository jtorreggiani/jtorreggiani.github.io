# Website translations

The site publishes English and Spanish. The language select beside the theme
toggle comes from `_data/languages.yml`. Selecting a language opens the same page
in that language and keeps its query string and anchor. Navigation stays in the
selected language. No browser translation service is required.

## Sources and generation

- `_data/ui_copy/<locale>.json`: navigation and site chrome labels.
- `_data/site_copy/<locale>.json`: shared website prose and labels.
- `_data/site_pages/<locale>.json`: page titles, subtitles, and descriptions.
- `_data/resume_localized/<locale>.json`, `_data/projects_localized/<locale>.json`:
  translated résumé and project descriptions.
- `_data/site_copy/reviewed_es.json`: editorially reviewed Spanish overrides.

`ruby script/site.rb` validates these datasets, writes the localized pages under
`es/`, and regenerates `_data/site_routes.json`, which drives the language select
and the `hreflang` tags. Commit the generated files with their sources. `just
check` runs the same validation without writing, and fails if the generated pages
are stale. `npm run resume` regenerates the PDF and text downloads for every
language.

Templates reach the dictionaries through `_includes/locale.html`, which resolves
`page.lang` into `ui_copy`, `site_copy`, `resume_data`, `projects_data`, and
`locale_prefix`. Every layout and page-level include starts with that include.

## Naming website copy keys

Website copy uses stable, semantic `snake_case` keys with a page or component
prefix, for example `about_heading`, `projects_view_github`, and
`resume_download_pdf`. Shared actions and organization names use `action_` and
`organization_` prefixes. Keep a key when its wording changes; rename it only when
its meaning or purpose changes. Do not derive keys from hashes or English text.
Use separate keys when identical wording has different translation contexts.

Templates read these keys directly, for example `{{ site_copy.about_heading }}`.
Add each key to every locale dictionary and update any reviewed overrides when
renaming. `script/check_site_copy.rb` enforces locale parity, nonempty strings,
the semantic key format, reviewed-override keys, and template references; it runs
as part of `script/site.rb`.

## Adding a language

1. Add its code, native name, and `/<code>` prefix to `_data/languages.yml`.
2. Supply every dataset listed above for the new locale. Preserve URLs,
   identifiers, mathematical notation, and code.
3. Run `ruby script/site.rb`, then build. The generator requires a complete route
   map; an incomplete language cannot silently fall back to English. The select
   gains the new option automatically.
4. Review desktop and mobile layouts, then regenerate the résumé downloads.

## Translation quality

The Spanish translations began as machine drafts and need editorial review.
Reviewed strings are recorded in `_data/site_copy/reviewed_es.json`. Revision
hashes identify the source text a translation was made from; they do not certify
human review or factual accuracy. Building and serving the site never run a
translator or download a model.
