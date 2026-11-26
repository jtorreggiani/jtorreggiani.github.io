#!/usr/bin/env ruby
# frozen_string_literal: true

# Maintains the /knowledge/ page tree from _data/knowledge.yml.
#
# _data/knowledge.yml is the single source of truth for the taxonomy. GitHub
# Pages allows no page-generator plugin, so every URL needs a real file; this
# script creates the stub for each discipline, subdiscipline, and topic in the
# data file, and deletes stubs whose entry has been removed.
#
# It also validates the prerequisite graph, which is the part worth running:
#   * every `requires` reference resolves to a real topic
#   * `requires` is used only for CROSS-subdiscipline prerequisites (within a
#     subdiscipline, order already encodes it)
#   * the graph has no cycles, counting both declared and sequential edges
#
# Usage:  ruby script/knowledge.rb [--check]
#         --check validates and reports drift without writing anything.

require "yaml"
require "fileutils"

ROOT = File.expand_path("..", __dir__)
KB = File.join(ROOT, "knowledge")
CHECK_ONLY = ARGV.include?("--check")

data = YAML.load_file(File.join(ROOT, "_data/knowledge.yml"))
foundations = YAML.load_file(File.join(ROOT, "_data/knowledge_foundations.yml"))

# ---------------------------------------------------------------- validation
errors = []
refs = {}
data.each do |d|
  d.fetch("subdisciplines").each do |s|
    s.fetch("topics").each do |t|
      ref = "#{d['slug']}/#{s['slug']}/#{t['slug']}"
      errors << "duplicate topic reference: #{ref}" if refs.key?(ref)
      refs[ref] = t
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

# ---------------------------------------------------------------- stub pages
# Titles may carry HTML entities for display; front matter and meta text want
# plain words instead.
def plain(str)
  str.gsub("&amp;", "and").gsub('"', "'")
end

STUB_NOTE = <<~'NOTE'
  {% comment %}
    Notes go here as plain HTML sections, replacing this comment. While the body
    is empty the layout shows a placeholder instead. Use <h2> for top-level note
    headings -- the page <h1>, summary, and prerequisites are rendered by the
    layout from _data/knowledge.yml.
  {% endcomment %}
NOTE

wanted = []
written = []
emit = lambda do |path, body|
  wanted << File.expand_path(path)
  next if File.exist?(path) && File.read(path) == body

  written << path.sub("#{ROOT}/", "")
  next if CHECK_ONLY

  FileUtils.mkdir_p(File.dirname(path))
  File.write(path, body)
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
      emit.call(File.join(KB, d["slug"], s["slug"], "#{t['slug']}.html"), <<~HTML + "\n" + STUB_NOTE)
        ---
        layout: topic
        discipline: #{d['slug']}
        subdiscipline: #{s['slug']}
        topic: #{t['slug']}
        title: #{plain(t['title'])}
        description: "Notes on #{plain(t['title'])} in Joe Torreggiani's knowledge base: #{plain(t['summary'])}"
        ---
      HTML
    end
  end
end

# ---------------------------------------------------------------- prune
# The hand-written landing page is not generated, so never remove it.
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
puts "pages: 1 landing + #{data.size} disciplines + " \
     "#{data.sum { |d| d['subdisciplines'].size }} subdisciplines + #{refs.size} topics"

if CHECK_ONLY
  if written.empty? && stale.empty?
    puts "stubs are in sync with the data file"
  else
    warn "stubs are OUT OF SYNC -- run: ruby script/knowledge.rb"
    written.each { |f| warn "  missing/stale: #{f}" }
    stale.each { |f| warn "  orphaned:      #{f.sub("#{ROOT}/", '')}" }
    exit 1
  end
else
  puts "wrote #{written.size} stub(s), pruned #{stale.size}" unless written.empty? && stale.empty?
end
