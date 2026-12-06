# Typed, ordered content chunks. All values are plain text except local image paths.
module KnowledgeChunks
  FIELDS = {
    'term' => %w[term question answer],
    'question' => %w[question answer],
    'image' => %w[question image alt answer],
    'cloze' => %w[question text answer]
  }.freeze
  module_function

  # Resolve into a fresh catalog; authored references never acquire copied prose.
  def resolve(catalog, registry)
    result = Marshal.load(Marshal.dump(catalog))
    aliases = Hash.new { |h, k| h[k] = [] }
    result.fetch('entries').each do |topic|
      next unless topic['kind'] == 'topic'
      topic.fetch('chunks').each do |placement|
        key = placement['chunk_ref'] || "#{topic['id']}/#{placement['id']}"
        aliases[key] << { 'topic' => topic['id'], 'card' => "chunk-#{placement['id']}" }
      end
    end
    result.fetch('entries').each do |topic|
      next unless topic['kind'] == 'topic'
      topic['chunks'] = topic.fetch('chunks').map do |placement|
        if placement['chunk_ref']
          unless (placement.keys - %w[id chunk_ref prerequisite_ids]).empty?
            raise "Shared chunk placement cannot override content: #{placement['id']}"
          end
          content = registry.fetch(placement['chunk_ref']) { raise "Unknown shared chunk: #{placement['chunk_ref']}" }
          unless (content.keys & %w[id chunk_ref prerequisite_ids canonical_id review_aliases]).empty?
            raise "Shared content cannot contain placement fields: #{placement['chunk_ref']}"
          end
          chunk = content.merge(placement.reject { |key, _| key == 'chunk_ref' })
          chunk['canonical_id'] = placement['chunk_ref']
        else
          chunk = placement
          chunk['canonical_id'] = "#{topic['id']}/#{placement['id']}"
        end
        chunk['review_aliases'] = aliases.fetch(chunk['canonical_id'])
        chunk
      end
    end
    result
  end

  def load_catalog(locale, root = Dir.pwd)
    require 'json'
    resolve(JSON.parse(File.read(File.join(root, "_data/knowledge_catalog/#{locale}.json"))),
      JSON.parse(File.read(File.join(root, "_data/knowledge_chunks/#{locale}.json"))))
  end

  def validate_shared(catalogs, registries)
    base = registries.fetch('en')
    registries.each do |locale, registry|
      raise "Shared translation IDs differ: #{locale}" unless registry.keys.sort == base.keys.sort
      registry.each do |id, chunk|
        raise "Invalid shared ID: #{id}" unless id.match?(/\A[a-z][a-z0-9-]*\z/)
        %w[type source_ids].each do |field|
          raise "Shared translation #{field} differs: #{id}" unless chunk[field] == base[id][field]
        end
      end
      placements = catalogs.fetch(locale).fetch('entries').select { |e| e['kind'] == 'topic' }
      used = placements.flat_map { |t| t.fetch('chunks').filter_map { |c| c['chunk_ref'] } }
      raise "Unused shared chunks: #{locale}" unless (registry.keys - used).empty?
      english_topics = catalogs.fetch('en').fetch('entries').select { |e| e['kind'] == 'topic' }
      structure = ->(topics) { topics.map { |t| [t['id'], t['chunks'].map { |c| [c['id'], c['chunk_ref'], c['prerequisite_ids']] }] } }
      raise "Translated placements differ: #{locale}" unless structure.call(placements) == structure.call(english_topics)
    end
  end

  def validate(entries, sources, root)
    prompts = {}
    entries.select { |entry| entry['kind'] == 'topic' }.each do |topic|
      topic.fetch('chunks').each do |chunk|
        next unless chunk['question'].is_a?(String)
        prompt = chunk['question'].downcase.gsub(/[‘’]/, "'").gsub(/\s+/, ' ').strip
        canonical = chunk['canonical_id'] || "#{topic['id']}/#{chunk['id']}"
        if prompts.key?(prompt) && prompts[prompt] != canonical
          raise "Duplicate question must use one shared chunk: #{chunk['question']}"
        end
        prompts[prompt] = canonical
      end
    end
    ids = entries.map { |entry| entry.fetch('id') }
    raise 'Duplicate catalog IDs' unless ids.uniq == ids
    entries.each do |entry|
      if entry['parent_id'] && !ids.include?(entry['parent_id'])
        raise "Unknown parent: #{entry['id']}"
      end
      next unless entry['kind'] == 'topic'
      chunks = entry.fetch('chunks')
      raise "Chunks must be an array: #{entry['id']}" unless chunks.is_a?(Array)
      seen = []
      canonical_ids = []
      chunks.each do |chunk|
        id = chunk.fetch('id')
        raise "Invalid/duplicate chunk ID: #{id}" unless id.match?(/\A[a-z][a-z0-9-]*\z/) && !seen.include?(id)
        prerequisites = chunk.fetch('prerequisite_ids', [])
        unless prerequisites.is_a?(Array) && prerequisites.uniq == prerequisites && prerequisites.all? { |prerequisite| seen.include?(prerequisite) }
          raise "Prerequisites must name distinct earlier cards in the same topic: #{id}"
        end
        seen << id
        if chunk['canonical_id']
          raise "Repeated shared chunk in topic: #{id}" if canonical_ids.include?(chunk['canonical_id'])
          canonical_ids << chunk['canonical_id']
        end
        fields = FIELDS.fetch(chunk.fetch('type')) { raise "Unknown chunk type: #{chunk['type']}" }
        fields.each { |field| raise "Missing #{field}: #{id}" unless chunk[field].is_a?(String) && !chunk[field].strip.empty? }
        refs = chunk.fetch('source_ids', [])
        raise "Invalid chunk sources: #{id}" unless refs.is_a?(Array) && refs.all? { |ref| sources.key?(ref) }
        if chunk['type'] == 'cloze'
          raise "Cloze must contain one {{blank}} marker: #{id}" unless chunk['text'].scan('{{blank}}').size == 1
        end
        if chunk['type'] == 'image'
          path = chunk['image']
          raise "Graphic must use an existing local asset: #{id}" unless path.start_with?('/img/') && !path.split('/').include?('..') && File.file?(File.join(root, path.delete_prefix('/')))
        end
      end
    end
  end

  def search_record(topic, chunk, labels)
    title = chunk.fetch('question')
    { 'id' => "#{topic['id']}/chunks/#{chunk['id']}", 'kind' => 'chunk',
      'canonical_id' => chunk['canonical_id'], 'parent_id' => topic['id'], 'title' => title, 'summary' => '',
      'context' => [topic['context'], topic['title']].compact.join(' › '),
      'keywords' => [labels.fetch(chunk['type']), chunk.fetch('answer'), chunk['term'], chunk['title'], chunk['text'], chunk['alt']].compact,
      'url' => "#{topic['url']}#chunk-#{chunk['id']}" }
  end
end
