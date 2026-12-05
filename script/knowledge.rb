#!/usr/bin/env ruby
# frozen_string_literal: true

# Maintains the /knowledge/ page tree from _data/knowledge.yml.
#
# _data/knowledge.yml is the single source of truth for the taxonomy. GitHub
# Pages allows no page-generator plugin, so every URL needs a real file; this
# script renders complete pages from structured JSON and shared templates,
# and deletes generated pages whose entry has been removed.
#
# It also validates the prerequisite graph, which is the part worth running:
#   * every `requires` reference resolves to a real topic
#   * `requires` is used only for CROSS-subdiscipline prerequisites (within a
#     subdiscipline, order already encodes it)
#   * the graph has no cycles, counting both declared and sequential edges
#   * every subdiscipline carries a `definition`, a `terms` glossary, and
#     `core` items, in that order of presentation (terms are introduced before
#     anything uses them), and the items stay within the formulation rules
#     (one fact per item, short answer, no sets)
#
# Usage:  ruby script/knowledge.rb [--check]
#         --check validates and reports drift without writing anything.

require "yaml"
require "fileutils"
require "date"
require "uri"
require_relative "lib/knowledge_content"

abort 'Knowledge is archived under archive/knowledge-2026-12-05; generation is paused.' if File.file?(File.expand_path('../archive/knowledge-2026-12-05/PAUSED', __dir__))

ROOT = File.expand_path("..", __dir__)
KB = File.join(ROOT, "knowledge")
CHECK_ONLY = ARGV.include?("--check")

tree = YAML.load_file(File.join(ROOT, "_data/knowledge.yml"))
if ARGV.first == '--source-revision'
  ref = ARGV.fetch(1)
  if File.file?(KnowledgeContent.path(ref)) && ref != 'index'
    puts KnowledgeContent.digest(ref)
  else
    children = tree
    node = nil
    ref.split('/').each do |slug|
      node = children.find { |entry| entry['slug'] == slug }
      abort "Unknown reference: #{ref}" unless node
      children = node['subdisciplines'] || node['topics'] || node['learning_paths'] || []
    end
    original = node.reject { |k, _| %w[subdisciplines topics learning_paths].include?(k) }
    puts Digest::SHA256.hexdigest(JSON.generate(original))
  end
  exit
end

# A container may contain further containers or ordered topic paths. Flatten
# containers for validation/generation, retaining their full ancestral path.
data = []
paths = []
collect = lambda do |nodes, parent|
  nodes.each do |node|
    abort "invalid slug: #{node['slug']}" unless node['slug'].to_s.match?(/\A[a-z0-9]+(?:-[a-z0-9]+)*\z/)
    path = [parent, node['slug']].compact.join('/')
    abort "duplicate taxonomy path: #{path}" if paths.include?(path)
    paths << path
    if node.key?('subdisciplines')
      abort "mixed topics and subdisciplines: #{path}" if node.key?('topics')
      data << node.merge('slug' => path, 'subdisciplines' => node['subdisciplines'].reject { |child| child.key?('subdisciplines') })
      collect.call(node['subdisciplines'], path)
    else
      abort "missing topics: #{path}" unless node['topics'].is_a?(Array) && !node['topics'].empty?
    end
  end
end
collect.call(tree, nil)
foundations = YAML.load_file(File.join(ROOT, "_data/knowledge_foundations.yml"))

# ---------------------------------------------------------------- validation
errors = []
citation_registry = YAML.load_file(File.join(ROOT, '_data/knowledge_sources.yml'))
citation_registry.each do |id, source|
  errors << "invalid citation ID: #{id}" unless id.match?(/\A[a-z0-9]+(?:-[a-z0-9]+)*\z/)
  %w[title author work publisher locator url accessed].each do |field|
    errors << "missing citation #{field}: #{id}" if source[field].to_s.strip.empty?
  end
  begin
    url = URI.parse(source['url'].to_s)
    errors << "citation URL must be HTTP(S): #{id}" unless %w[http https].include?(url.scheme) && url.host
    Date.iso8601(source['accessed'].to_s)
  rescue URI::InvalidURIError, Date::Error
    errors << "invalid citation URL or access date: #{id}"
  end
end
check_source_ids = lambda do |value, where|
  value.to_s.split(',').each do |id|
    errors << "unknown citation #{id.strip}: #{where}" unless citation_registry.key?(id.strip)
  end
end
check_data_citations = lambda do |value|
  if value.is_a?(Hash)
    if value.key?('subdisciplines') || value.key?('topics')
      count = value.fetch('terms', []).size
      errors << "discipline or subdiscipline needs 7–10 foundational terms: #{value['slug']} (#{count})" unless (7..10).cover?(count)
      overview_refs = %w[definition_refs summary_refs overview_refs example_refs].map { |key| value[key] }
      overview_items = value.fetch('terms', []) + value.fetch('core', [])
      overview_refs.concat(overview_items.map { |item| item['refs'] })
      unless overview_refs.any? { |refs| !refs.to_s.strip.empty? }
        errors << "overview needs a specific reference on at least one teaching item: #{value['slug']}"
      end
    end
    value.each do |key, child|
      check_source_ids.call(child, "taxonomy #{key}") if key == 'refs' || key.end_with?('_refs')
      check_data_citations.call(child)
    end
  elsif value.is_a?(Array)
    value.each { |child| check_data_citations.call(child) }
  end
end
check_data_citations.call(tree)
refs = {}
data.each do |d|
  %w[definition overview example].each do |field|
    errors << "missing discipline #{field}: #{d['slug']}" if d[field].to_s.strip.empty?
  end
  if !d['terms'].is_a?(Array) || d['terms'].empty? ||
     d['terms'].any? { |term| term['term'].to_s.strip.empty? || term['def'].to_s.strip.empty? }
    errors << "missing discipline terminology: #{d['slug']}"
  end
  if !d['core'].is_a?(Array) || d['core'].empty? ||
     d['core'].any? { |item| item['q'].to_s.strip.empty? || item['a'].to_s.strip.empty? }
    errors << "missing discipline core details: #{d['slug']}"
  end
  d.fetch("subdisciplines").each do |s|
    s.fetch("topics").each do |t|
      ref = "#{d['slug']}/#{s['slug']}/#{t['slug']}"
      errors << "duplicate topic reference: #{ref}" if refs.key?(ref)
      refs[ref] = t
    end
  end
end

# Optional child learning paths belong to a topic, without changing its place
# in the parent curriculum. Their order is a suggested reading sequence.
learning_paths = {}
refs.each do |ref, topic|
  next unless topic.key?('learning_paths')
  children = topic['learning_paths']
  unless children.is_a?(Array) && !children.empty?
    errors << "missing learning paths: #{ref}"
    next
  end
  children.each do |child|
    slug = child['slug'].to_s
    errors << "invalid learning path slug: #{ref}/#{slug}" unless slug.match?(/\A[a-z0-9]+(?:-[a-z0-9]+)*\z/)
    child_ref = "#{ref}/#{slug}"
    errors << "duplicate learning path: #{child_ref}" if learning_paths.key?(child_ref)
    %w[title summary category].each do |field|
      errors << "missing learning path #{field}: #{child_ref}" if child[field].to_s.strip.empty?
    end
    learning_paths[child_ref] = child
  end
end

# Subdiscipline definitions, terminology, and core items. Written to Wozniak's
# twenty rules, and the two rules that can be checked by machine are checked
# here: the minimum information principle (an answer that needs a paragraph is
# several items pretending to be one) and the ban on sets (an item asking for
# "the four X" is close to unlearnable). Length caps are deliberately generous
# -- they catch drift into prose, not a well-formulated long sentence.
Q_MAX = 110
A_MAX = 80
SET_PROMPT = /\b(list|name|enumerate|what are the (two|three|four|five|six))\b/i

data.each do |d|
  d.fetch("subdisciplines").each do |s|
    where = "#{d['slug']}/#{s['slug']}"
    definition = s["definition"].to_s.strip
    errors << "missing definition: #{where}" if definition.empty?
    errors << "missing subject overview: #{where}" if s['overview'].to_s.strip.empty?
    errors << "definition should be one sentence: #{where}" if definition.count(".") > 1
    errors << "missing example: #{where}" if s['example'].to_s.strip.empty?
    begin
      Date.iso8601(s['reviewed'].to_s)
    rescue ArgumentError
      errors << "missing/invalid review date: #{where}"
    end
    sources = s['sources'] || []
    errors << "missing sources: #{where}" if sources.empty?
    sources.each do |source|
      begin
        url = URI.parse(source['url'].to_s)
        valid = %w[http https].include?(url.scheme) && !url.host.to_s.empty?
      rescue URI::InvalidURIError
        valid = false
      end
      errors << "invalid source: #{where}" unless valid && !source['title'].to_s.strip.empty?
    end

    terms = s["terms"] || []
    errors << "missing terms: #{where}" if terms.empty?
    names = []
    terms.each do |t|
      name = t["term"].to_s.strip
      defn = t["def"].to_s.strip
      errors << "term missing name or definition: #{where}" if name.empty? || defn.empty?
      errors << "term over 40 chars: #{where} -- #{name}" if name.length > 40
      errors << "term definition over 110 chars (tighten it): #{where} -- #{name}" if defn.length > 110
      errors << "term definition is prose, not a definition: #{where} -- #{name}" if defn.include?(". ")
      errors << "duplicate term: #{where} -- #{name}" if names.include?(name.downcase)
      names << name.downcase
    end

    core = s["core"] || []
    errors << "missing core items: #{where}" if core.empty?
    core.each do |item|
      q = item["q"].to_s.strip
      a = item["a"].to_s.strip
      errors << "core item missing q or a: #{where}" if q.empty? || a.empty?
      errors << "core question over #{Q_MAX} chars: #{where} -- #{q}" if q.length > Q_MAX
      errors << "core answer over #{A_MAX} chars (split it): #{where} -- #{q}" if a.length > A_MAX
      errors << "core answer is a sentence, not an answer: #{where} -- #{q}" if a.include?(". ")
      errors << "core item asks for a set: #{where} -- #{q}" if q.match?(SET_PROMPT)
    end
  end
end

# Validate authored records as semantic HTML before checking generated-file drift.
if CHECK_ONLY
  Dir.glob(File.join(KB, '**/*.html')).each do |path|
    ref = path.delete_prefix(KB + "/").delete_suffix(".html")
    html = ref != "index" && File.file?(KnowledgeContent.path(ref)) ? KnowledgeContent.render(ref) : File.read(path)
    html.scan(/\{%\s*include knowledge_citation\.html\s+refs=(["'])(.*?)\1/).each do |_, ids|
      check_source_ids.call(ids, path)
    end
    # The landing page explains site organization, including its navigation terms.
    next if path == File.join(KB, 'index.html')
    html.scan(/<dd\b[^>]*>(.*?)<\/dd>/m).flatten.each do |answer|
      errors << "answer missing citation status: #{path}" unless answer.include?('include knowledge_citation.html')
    end
    html.scan(/<details class="problem-steps">(.*?)<\/details>/m).flatten.each do |solution|
      errors << "solution missing citation status: #{path}" unless solution.include?('include knowledge_citation.html')
    end
  end
  (refs.keys + learning_paths.keys).each do |ref|
    path = File.join(KB, "#{ref}.html")
    next unless File.exist?(path) # The drift check below reports missing files.
    body = KnowledgeContent.render(ref)
    body = body.gsub(/\{%\s*comment\s*%\}.*?\{%\s*endcomment\s*%\}/m, "").strip
    if body.empty? || body.include?("Notes go here")
      errors << "missing topic content: #{ref}"
    elsif !body.match?(/<h2>Sources(?: and further reading)?<\/h2>/)
      errors << "missing topic sources section: #{ref}"
    end
    # Every topic and child path introduces the whole and its connections
    # before terminology/concepts. IDs are allowed for existing deep links.
    # This checks structure, not the quality or accuracy of the explanation.
    orientation = body.match(/\A<h2\b[^>]*>The whole, before the parts<\/h2>(.*?)<h2\b[^>]*>Terminology and core concepts<\/h2>/m)
    unless orientation && orientation[1].match?(/<p>\s*\S.*?<\/p>/m) &&
           orientation[1].include?("{% include knowledge_topic_map.html %}") &&
           !orientation[1].match?(/<h2\b|class="(?:concept-list|item-list|term-list|problem-list)"/)
      errors << "topic must introduce the whole and subject map before core concepts: #{ref}"
    end
  end
end

# Prerequisite edges: declared cross-references plus the implicit "previous
# topic in the same subdiscipline" edge that the ordering stands for.
edges = {}
data.each do |d|
  d.fetch("subdisciplines").each do |s|
    topics = s.fetch("topics")
    topics.each_with_index do |t, i|
      ref = "#{d['slug']}/#{s['slug']}/#{t['slug']}"
      requires = t["requires"] || []
      requires.each do |r|
        errors << "unresolvable requires: #{ref} -> #{r}" unless refs.key?(r)
        if r.start_with?("#{d['slug']}/#{s['slug']}/")
          errors << "requires must be cross-subdiscipline (order covers the rest): #{ref} -> #{r}"
        end
      end
      deps = requires.dup
      deps << "#{d['slug']}/#{s['slug']}/#{topics[i - 1]['slug']}" if i > 0
      edges[ref] = deps
    end
  end
end

state = {}
visit = lambda do |node, stack|
  case state[node]
  when :open then errors << "prerequisite cycle: #{(stack + [node]).join(' -> ')}"
  when :done then nil
  else
    state[node] = :open
    (edges[node] || []).each { |m| visit.call(m, stack + [node]) }
    state[node] = :done
  end
end
edges.each_key { |n| visit.call(n, []) }

foundations.each do |f|
  errors << "unresolvable foundation: #{f['ref']}" unless refs.key?(f["ref"])
end

unless errors.empty?
  warn "knowledge taxonomy is invalid:"
  errors.uniq.sort.each { |e| warn "  #{e}" }
  exit 1
end

(refs.keys + learning_paths.keys).each { |ref| KnowledgeContent.load(ref) }

# ---------------------------------------------------------- generated pages
# Every page is derived from structured content and the shared block renderer.
# Existing generated bodies are replaced, so all authoring belongs in _data.
# Titles may carry HTML entities for display; front matter and meta text want
# plain words instead.
def plain(str)
  str.gsub("&amp;", "and").gsub('"', "'")
end

wanted = []
written = []
# front: generated page metadata.
# default: shared landing structure, or empty body for overview/redirect pages.
emit = lambda do |path, front, default = ""|
  wanted << File.expand_path(path)
  existing = File.exist?(path) ? File.read(path) : nil

  ref = path.delete_prefix(KB + "/").delete_suffix(".html")
  source = KnowledgeContent.path(ref)
  metadata = YAML.safe_load(front)
  body = ref != "index" && File.file?(source) ? KnowledgeContent.render(ref, continuation: metadata["layout"] == "topic") : default
  metadata['lang'] = 'en'
  metadata['knowledge_ref'] = ref.delete_suffix('/index')
  metadata['knowledge_ref'] = '' if ref == 'index'
  content = YAML.dump(metadata) + "---\n{% include knowledge_locale.html %}\n" + body
  next if existing == content

  written << path.sub("#{ROOT}/", "")
  next if CHECK_ONLY

  FileUtils.mkdir_p(File.dirname(path))
  File.write(path, content)
end

data.each do |d|
  emit.call(File.join(KB, d["slug"], "index.html"), <<~HTML)
    ---
    layout: discipline
    discipline: #{d['slug']}
    title: #{plain(d['title'])}
    description: "#{plain(d['title'])} in Joe Torreggiani's knowledge base: #{plain(d['summary'])}"
    ---
  HTML

  d.fetch("subdisciplines").each do |s|
    emit.call(File.join(KB, d["slug"], s["slug"], "index.html"), <<~HTML)
      ---
      layout: subdiscipline
      discipline: #{d['slug']}
      subdiscipline: #{s['slug']}
      title: #{plain(s['title'])}
      description: "#{plain(s['title'])} in Joe Torreggiani's knowledge base: #{plain(s['summary'])}"
      ---
    HTML

    s.fetch("topics").each do |t|
      emit.call(File.join(KB, d["slug"], s["slug"], "#{t['slug']}.html"), <<~HTML)
        ---
        layout: topic
        discipline: #{d['slug']}
        subdiscipline: #{s['slug']}
        topic: #{t['slug']}
        title: #{plain(t['title'])}
        description: "Notes on #{plain(t['title'])} in Joe Torreggiani's knowledge base: #{plain(t['summary'])}"
        ---
      HTML

      (t['learning_paths'] || []).each do |child|
        emit.call(File.join(KB, d['slug'], s['slug'], t['slug'], "#{child['slug']}.html"), <<~HTML)
          ---
          layout: learning_path
          discipline: #{d['slug']}
          subdiscipline: #{s['slug']}
          topic: #{t['slug']}
          learning_path: #{child['slug']}
          title: #{plain(child['title'])}
          description: "#{plain(child['summary'])}"
          ---
        HTML
      end

    end
  end
end

# The landing template owns structure; all prose comes from locale data.
landing = JSON.parse(File.read(File.join(ROOT, '_data/knowledge_content/en/index.json')))
emit.call(File.join(KB, 'index.html'), YAML.dump(landing) + "---\n",
          File.read(File.join(ROOT, 'script/templates/knowledge-index.html')))

# Keep moved public URLs working. Targets must be canonical generated pages.
redirects = YAML.load_file(File.join(ROOT, "_data/knowledge_redirects.yml")) || {}
canonical = wanted.dup
redirects.each do |old, target|
  source_path = File.join(KB, old.end_with?("/") ? "#{old}index.html" : "#{old}.html")
  target_path = File.join(KB, "#{target}index.html")
  target_path = File.join(KB, "#{target.chomp('/')}.html") unless canonical.include?(target_path)
  abort "invalid redirect target: #{target}" unless canonical.include?(target_path)
  abort "redirect shadows canonical page: #{old}" if canonical.include?(source_path)
  emit.call(source_path, <<~HTML)
    ---
    layout: knowledge_redirect
    redirect_to: /knowledge/#{target}
    ---
  HTML
end

# Spanish pages are published only when a complete, current translation exists.
# Structural overrides cannot change the hierarchy or prerequisite graph.
locale_dir = File.join(ROOT, '_data/knowledge_translations')
localized_outputs = []
write_output = lambda do |path, text|
  localized_outputs << path
  next if File.file?(path) && File.read(path) == text
  written << path.delete_prefix(ROOT + '/')
  unless CHECK_ONLY
    FileUtils.mkdir_p(File.dirname(path))
    File.write(path, text)
  end
end
languages = YAML.load_file(File.join(ROOT, '_data/languages.yml'))
routes = languages.to_h { |l| [l['code'], { '' => l['prefix'] + '/knowledge/' }] }
canonical.each do |path|
  ref = path.delete_prefix(KB + '/').delete_suffix('.html').delete_suffix('/index')
  ref = '' if ref == 'index'
  routes['en'][ref] = "/knowledge/#{ref}#{ref.empty? ? '' : '/'}"
end
languages.reject { |language| language['default'] }.each do |language|
  locale = language['code']
  locale_file = File.join(locale_dir, locale + '.json')
  overrides = JSON.parse(File.read(locale_file))
  foundation_text = JSON.parse(File.read(File.join(ROOT, '_data/knowledge_foundation_translations', locale + '.json')))
  abort "Missing translated foundations: #{locale}" unless foundations.all? { |f| !foundation_text[f['ref']].to_s.empty? }
  localized_tree = Marshal.load(Marshal.dump(tree))
  seen = []
  published_overviews = {}
  localize = lambda do |nodes, parent|
    nodes.each do |node|
      ref = [parent, node['slug']].compact.join('/')
      seen << ref
      override = overrides.fetch(ref, {})
      publication = override['_publication']
      if publication
        abort "Only overview nodes use _publication: #{ref}" unless node['subdisciplines'] || node['topics']
        required = %w[title summary definition overview example terms core]
        required << 'sources' if node['sources']
        abort "Incomplete overview translation: #{ref}" unless required.all? { |field| override.key?(field) && !override[field].to_s.empty? }
        original_content = node.reject { |k, _| %w[subdisciplines topics learning_paths].include?(k) }
        expected = Digest::SHA256.hexdigest(JSON.generate(original_content))
        abort "Stale overview translation: #{ref}" unless publication['source_revision'] == expected
        %w[terms core].each do |field|
          abort "Translation changed #{field} structure: #{ref}" unless override[field].is_a?(Array) && override[field].size == node[field].size
          node[field].each_with_index do |item, i|
            abort "Translation changed citation status: #{ref}" unless item['refs'] == override[field][i]['refs']
          end
        end
        published_overviews[ref] = node['subdisciplines'] ? 'discipline' : 'subdiscipline'
      end
      forbidden = override.keys - %w[title summary definition overview example terms core sources category _publication]
      abort "Translation changes structure: #{ref}: #{forbidden.join(', ')}" unless forbidden.empty?
      node.merge!(override.reject { |k, _| k == '_publication' })
      %w[subdisciplines topics learning_paths].each { |field| localize.call(node[field], ref) if node[field] }
    end
  end
  localize.call(localized_tree, nil)
  abort "Unknown translation references: #{(overrides.keys - seen).join(', ')}" unless (overrides.keys - seen).empty?
  write_output.call(File.join(ROOT, '_data/knowledge_localized', "#{locale}.json"), JSON.pretty_generate(localized_tree) + "\n")
  Dir.glob(File.join(ROOT, '_data/knowledge_content', locale, '*.json')).sort.each do |source|
    next if File.basename(source) == 'index.json'
    ref = JSON.parse(File.read(source)).fetch('id').gsub('__', '/')
    abort "Unknown translated page: #{ref}" unless refs.key?(ref) || learning_paths.key?(ref)
    KnowledgeContent.validate_translation(ref, locale)
    abort "Missing translated title/summary: #{ref}" unless %w[title summary].all? { |k| overrides.dig(ref, k).to_s.length > 0 }
    # Read generated metadata deterministically, including in check mode.
    parts = ref.split('/')
    front = { 'layout' => refs.key?(ref) ? 'topic' : 'learning_path' }
    front['learning_path'] = parts.pop unless refs.key?(ref)
    front['topic'] = parts.pop
    front['subdiscipline'] = parts.pop
    front['discipline'] = parts.join('/')
    front.merge!('lang' => locale, 'knowledge_ref' => ref,
                 'title' => overrides[ref]['title'], 'description' => overrides[ref]['summary'])
    body = KnowledgeContent.render(ref, locale, continuation: front["layout"] == "topic")
    destination = File.join(ROOT, locale, 'knowledge', "#{ref}.html")
    write_output.call(destination, YAML.dump(front) + "---\n{% include knowledge_locale.html %}\n" + body)
    routes[locale][ref] = "/#{locale}/knowledge/#{ref}/"
  end
  published_overviews.each do |ref, layout|
    front = { 'layout' => layout, 'lang' => locale, 'knowledge_ref' => ref,
              'title' => overrides[ref]['title'], 'description' => overrides[ref]['summary'] }
    if layout == 'discipline'
      front['discipline'] = ref
    else
      parts = ref.split('/')
      front['subdiscipline'] = parts.pop
      front['discipline'] = parts.join('/')
    end
    write_output.call(File.join(ROOT, locale, 'knowledge', ref, 'index.html'),
                      YAML.dump(front) + "---\n{% include knowledge_locale.html %}\n")
    routes[locale][ref] = "/#{locale}/knowledge/#{ref}/"
  end
  landing = JSON.parse(File.read(File.join(ROOT, '_data/knowledge_content', locale, 'index.json')))
  landing['knowledge_ref'] = ''
  body = File.read(File.join(ROOT, 'script/templates/knowledge-index.html'))
  write_output.call(File.join(ROOT, locale, 'knowledge/index.html'), YAML.dump(landing) + "---\n{% include knowledge_locale.html %}\n" + body)
end
languages.each { |l| abort "Incomplete knowledge locale: #{l['code']}" unless routes[l['code']].keys.sort == routes['en'].keys.sort }
write_output.call(File.join(ROOT, '_data/knowledge_routes.json'), JSON.pretty_generate(routes) + "\n")
localized_stale = languages.reject { |l| l['default'] }.flat_map { |l| Dir.glob(File.join(ROOT, l['code'], 'knowledge/**/*.html')) } - localized_outputs
written.concat(localized_stale.map { |f| "orphaned: #{f.delete_prefix(ROOT + '/')}" })
localized_stale.each { |f| File.delete(f) } unless CHECK_ONLY

# ---------------------------------------------------------------- prune
# The generated landing page always belongs to the canonical route set.
wanted << File.expand_path(File.join(KB, "index.html"))
stale = Dir.glob(File.join(KB, "**", "*.html"))
             .reject { |f| wanted.include?(File.expand_path(f)) }
unless CHECK_ONLY
  stale.each { |f| File.delete(f) }
  # Clear out directories left empty by a removed entry.
  Dir.glob(File.join(KB, "**")).select { |f| File.directory?(f) }
     .sort_by { |f| -f.length }
     .each { |dir| Dir.rmdir(dir) if Dir.empty?(dir) }
end

puts "validated #{refs.size} topics: all references resolve, no prerequisite cycles"
puts "validated #{learning_paths.size} child learning paths"
puts "pages: 1 landing + #{tree.size} disciplines + #{data.size - tree.size} nested groups + " \
     "#{data.sum { |d| d['subdisciplines'].size }} subdisciplines + #{refs.size} topics"

if CHECK_ONLY
  if written.empty? && stale.empty?
    puts "generated pages are in sync with their sources"
  else
    warn "generated pages are OUT OF SYNC -- run: ruby script/knowledge.rb"
    written.each { |f| warn "  missing/stale: #{f}" }
    stale.each { |f| warn "  orphaned:      #{f.sub("#{ROOT}/", '')}" }
    exit 1
  end
else
  puts "wrote #{written.size} generated file(s), pruned #{stale.size}" unless written.empty? && stale.empty?
end
