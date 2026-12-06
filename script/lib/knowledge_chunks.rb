# Typed, ordered content chunks. All values are plain text except local image paths.
module KnowledgeChunks
  FIELDS = {
    'term' => %w[term question answer],
    'question' => %w[question answer],
    'image' => %w[question image alt answer],
    'cloze' => %w[question text answer]
  }.freeze
  module_function

  def validate(entries, sources, root)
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
      chunks.each do |chunk|
        id = chunk.fetch('id')
        raise "Invalid/duplicate chunk ID: #{id}" unless id.match?(/\A[a-z][a-z0-9-]*\z/) && !seen.include?(id)
        prerequisites = chunk.fetch('prerequisite_ids', [])
        unless prerequisites.is_a?(Array) && prerequisites.uniq == prerequisites && prerequisites.all? { |prerequisite| seen.include?(prerequisite) }
          raise "Prerequisites must name distinct earlier cards in the same topic: #{id}"
        end
        seen << id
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
      'parent_id' => topic['id'], 'title' => title, 'summary' => '',
      'context' => [topic['context'], topic['title']].compact.join(' › '),
      'keywords' => [labels.fetch(chunk['type']), chunk.fetch('answer'), chunk['term'], chunk['title'], chunk['text'], chunk['alt']].compact,
      'url' => "#{topic['url']}#chunk-#{chunk['id']}" }
  end
end
