#!/usr/bin/env ruby
# Generate ordinary localized pages and the route index used by the language select.
require 'yaml'
require 'json'
require 'date'
require 'fileutils'
require_relative 'check_site_copy'
require_relative 'lib/resume_variants'
ROOT = File.expand_path('..', __dir__)
CHECK = ARGV.include?('--check')
validate_site_copy(ROOT)
def complete_shape?(source, translation)
  case source
  when Hash
    translation.is_a?(Hash) && source.all? { |key, value| translation.key?(key) && complete_shape?(value, translation[key]) }
  when Array
    translation.is_a?(Array) && source.length == translation.length && source.zip(translation).all? { |a, b| complete_shape?(a, b) }
  else
    translation.is_a?(source.class) && (!source.is_a?(String) || source.empty? || !translation.empty?)
  end
end
languages = YAML.load_file(File.join(ROOT, '_data/languages.yml'))
abort 'Exactly one default language (en) is required' unless languages.count { |l| l['default'] } == 1 && languages.find { |l| l['default'] }['code'] == 'en'
abort 'Duplicate locale codes' unless languages.map { |l| l['code'] }.uniq.size == languages.size
languages.each do |language|
  code = language.fetch('code')
  abort "Invalid locale: #{code}" unless code.match?(/\A[a-z]{2}(?:-[A-Za-z]{2,4})?\z/)
  abort "Invalid locale prefix: #{code}" unless language['prefix'] == (code == 'en' ? '' : "/#{code}")
end
english_copy = JSON.parse(File.read(File.join(ROOT, '_data/site_copy/en.json')))
english_ui = JSON.parse(File.read(File.join(ROOT, '_data/knowledge_ui/en.json')))
languages.each do |language|
  code = language['code']
  copy = JSON.parse(File.read(File.join(ROOT, '_data/site_copy', code + '.json')))
  ui = JSON.parse(File.read(File.join(ROOT, '_data/knowledge_ui', code + '.json')))
  abort "Incomplete site copy: #{code}" unless (english_copy.keys - copy.keys).empty?
  abort "Incomplete UI: #{code}" unless (english_ui.keys - ui.keys).empty?
  next if language['default']
  %w[resume projects].each do |dataset|
    path = File.join(ROOT, '_data', "#{dataset}_localized", code + '.json')
    abort "Missing #{dataset} translation: #{code}" unless File.file?(path)
    original = YAML.load_file(File.join(ROOT, '_data', dataset + '.yml'))
    # Compare against the resolved résumé: the tailored versions are English-only,
    # so a `versions:`/`except:` highlight mapping is not something es.json mirrors.
    original = ResumeVariants.resolve(original) if dataset == 'resume'
    translated = JSON.parse(File.read(path))
    abort "Incomplete #{dataset} translation: #{code}" unless complete_shape?(original, translated)
  end
end
routes = {}
knowledge = JSON.parse(File.read(File.join(ROOT, '_data/knowledge_routes.json')))
knowledge.fetch('en').each do |ref, url|
  routes[url] = languages.to_h { |l| [l['code'], knowledge.fetch(l['code']).fetch(ref)] }
end
sources = %w[index.html work.html projects.html resume.html resume-print.html 404.html] + Dir.glob(File.join(ROOT, '_posts/*.md')).map { |p| p.delete_prefix(ROOT + '/') }
changed = []
write = lambda do |path, content|
  next if File.file?(path) && File.read(path) == content
  changed << path.delete_prefix(ROOT + '/')
  unless CHECK
    FileUtils.mkdir_p(File.dirname(path)); File.write(path, content)
  end
end
languages.reject { |l| l['default'] }.each do |language|
  code = language['code']
  write.call(File.join(ROOT, code, 'feed.xml'), YAML.dump({'layout'=>nil, 'lang'=>code}) + "---\n{% include localized_feed.xml %}\n")
  extras = JSON.parse(File.read(File.join(ROOT, '_data/site_copy', "extra_#{code}.json")))
  extras.each do |key, value|
    next unless key.start_with?('img/knowledge/')
    write.call(File.join(ROOT, 'img', code, key.delete_prefix('img/')), value)
  end
  citations = YAML.load_file(File.join(ROOT, '_data/knowledge_sources.yml'))
  citations.each do |id, source|
    %w[title locator].each { |field| source[field] = extras.fetch("citation:#{id}:#{field}") }
  end
  write.call(File.join(ROOT, '_data/knowledge_sources_localized', code + '.json'), JSON.pretty_generate(citations) + "\n")
end
sources.each do |source|
  text = File.read(File.join(ROOT, source))
  match = text.match(/\A---\s*\n(.*?)\n---(.*)\z/m)
  abort "Missing front matter: #{source}" unless match
  metadata = YAML.safe_load(match[1], permitted_classes: [Date, Time])
  body = match[2]
  if source.start_with?('_posts/')
    name = File.basename(source, '.md')
    date, slug = name.match(/\A(\d{4}-\d{2}-\d{2})-(.+)\z/).captures
    canonical = '/' + date.tr('-', '/') + '/' + slug + '/'
  else
    canonical = metadata['permalink'] || (source == 'index.html' ? '/' : '/' + File.basename(source, '.html') + '/')
  end
  routes[canonical] = {'en'=>canonical}
  languages.reject { |l| l['default'] }.each do |language|
    locale = language['code']; prefix = language['prefix']
    page_copy = JSON.parse(File.read(File.join(ROOT, '_data/site_pages', "#{locale}.json"))).fetch(source)
    abort "Missing page metadata: #{locale}/#{source}" unless (metadata.keys & %w[title subtitle description]).all? { |key| !page_copy[key].to_s.empty? }
    front = metadata.merge(page_copy).merge('lang'=>locale, 'translation_key'=>canonical, 'permalink'=>prefix + canonical)
    # A permalink that names a file (/404.html) is written at that path; directory
    # permalinks (/work/) get an index.html inside them. Cloudflare's
    # notFoundHandling: "404-page" walks up from the request path, so es/404.html
    # is what serves a Spanish 404 for every /es/* miss.
    path = if canonical.end_with?('.html')
      File.join(ROOT, prefix.delete_prefix('/'), canonical.delete_prefix('/'))
    else
      File.join(ROOT, prefix.delete_prefix('/'), canonical.delete_prefix('/'), 'index.html')
    end
    write.call(path, YAML.dump(front) + "---\n{% include knowledge_locale.html %}\n" + body)
    routes[canonical][locale] = prefix + canonical
  end
end
write.call(File.join(ROOT, '_data/site_routes.json'), JSON.pretty_generate(routes) + "\n")
if CHECK && changed.any?
  abort "Site pages out of sync; run ruby script/site.rb:\n  #{changed.join("\n  ")}"
end
puts "Validated #{routes.size} routes in #{languages.size} languages; #{changed.size} generated files #{CHECK ? 'need updating' : 'updated'}."
