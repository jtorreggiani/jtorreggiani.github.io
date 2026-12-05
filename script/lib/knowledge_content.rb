# frozen_string_literal: true
require 'json'
require 'erb'
require 'cgi'
require 'digest'

# JSON is the authored source. This renderer owns the repeated semantic markup;
# Jekyll subsequently resolves the existing citation/navigation includes.
module KnowledgeContent
  ROOT = File.expand_path('../..', __dir__)
  TYPES = JSON.parse(File.read(File.join(ROOT, 'script/templates/knowledge-block-types.json'))).freeze
  TEMPLATE = ERB.new(File.read(File.join(ROOT, 'script/templates/knowledge-block.erb')), trim_mode: '-')
  module_function

  def key(ref)
    ref.gsub('/', '__')
  end

  def path(ref, locale = 'en')
    File.join(ROOT, '_data/knowledge_content', locale, "#{key(ref)}.json")
  end

  def load(ref, locale = 'en')
    filename = path(ref, locale)
    raise "Missing #{locale} content: #{ref}" unless File.file?(filename)
    document = JSON.parse(File.read(filename))
    raise "Content ID/locale mismatch: #{filename}" unless document['id'] == key(ref) && document['locale'] == locale
    validate(document.fetch('blocks'), filename)
    document
  end

  def validate(blocks, filename, ids = [])
    raise "Expected block array: #{filename}" unless blocks.is_a?(Array)
    blocks.each do |block|
      type = block.fetch('type')
      raise "Unknown block type #{type}: #{filename}" unless TYPES.key?(type) || %w[template rich_media].include?(type)
      id = block.fetch('id')
      raise "Duplicate/invalid block ID #{id}: #{filename}" unless id.match?(/\A[a-z][a-z0-9_-]*\z/) && !ids.include?(id)
      ids << id
      raise "Ambiguous block #{id}" if block.key?('blocks') && block.key?('content')
      validate(block['blocks'], filename, ids) if block.key?('blocks')
      raise "Invalid text #{id}" if block.key?('content') && !block['content'].is_a?(String)
      raise "Missing content #{id}" unless block.key?('content') || block.key?('blocks') || %w[image separator].include?(type)
      raise "Invalid attributes #{id}" if block.key?('attributes') && !block['attributes'].is_a?(Hash)
    end
  end

  def render_blocks(blocks)
    blocks.map do |block|
      tag, defaults = TYPES.fetch(block['type'], [nil, {}])
      attrs = defaults.merge(block.fetch('attributes', {}))
      attributes = attrs.map { |name, value| value.nil? ? " #{name}" : " #{name}=\"#{CGI.escapeHTML(value)}\"" }.join
      void = %w[img hr].include?(tag)
      TEMPLATE.result(binding)
    end.join
  end

  def render(ref, locale = 'en', continuation: false)
    blocks = load(ref, locale).fetch('blocks')
    normalize_sections(blocks, locale)
    if locale != 'en'
      extras_path = File.join(ROOT, '_data/site_copy', "extra_#{locale}.json")
      extras = File.file?(extras_path) ? JSON.parse(File.read(extras_path)) : {}
      translate_attributes = lambda do |items|
        items.each do |block|
          if block['content'] && !%w[script code template].include?(block['type'])
            block['content'] = block['content'].gsub(/(alt|title|aria-label)="([^"]*)"/) do
              name, original = Regexp.last_match(1), Regexp.last_match(2)
              translated = extras["attribute:#{original}"]
              translated ? "#{name}=\"#{CGI.escapeHTML(CGI.unescapeHTML(translated))}\"" : Regexp.last_match(0)
            end
          end
          translate_attributes.call(block['blocks']) if block['blocks']
        end
      end
      translate_attributes.call(blocks)
    end
    return render_blocks(blocks) unless continuation

    # Navigation belongs before the bibliography, independent of heading language.
    sources = blocks.index { |block| block['type'] == 'sources' }
    raise "Missing sources block: #{ref}" unless sources
    heading = (0...sources).to_a.reverse.find { |i| blocks[i]['type'] == 'section_heading' }
    raise "Missing sources heading: #{ref}" unless heading
    render_blocks(blocks.take(heading)) +
      "{% include knowledge_topic_continuation.html %}\n" +
      render_blocks(blocks.drop(heading))
  end

  # Keep the reading structure independent of when a topic was authored.
  # Short exercises use the same semantic list as longer problem sets.
  def normalize_sections(blocks, locale)
    practice_labels = ['Try an example', 'Problems that prove it', 'Practice and recall',
      'Prueba un ejemplo', 'Prueba con un ejemplo', 'Problemas que lo prueban', 'Practicar y recordar']
    blocks.each_with_index do |block, i|
      next unless block['type'] == 'section_heading'
      if i.zero?
        block['content'] = locale == 'es' ? 'El todo, antes de las partes' : 'The whole, before the parts'
      elsif blocks[i + 1]&.dig('type') == 'concepts'
        block['content'] = locale == 'es' ? 'Terminología y conceptos básicos' : 'Terminology and core concepts'
      elsif blocks[i + 1]&.dig('type') == 'sources'
        block['content'] = locale == 'es' ? 'Fuentes y lecturas complementarias' : 'Sources and further reading'
      elsif practice_labels.include?(block['content']) ||
          (blocks[i + 1]&.dig('type') == 'paragraph' && blocks[i + 2]&.dig('type') == 'solution')
        block['content'] = locale == 'es' ? 'Práctica' : 'Practice'
      end
    end
    i = 0
    while i < blocks.length - 2
      if blocks[i]['type'] == 'section_heading' &&
          blocks[i + 1]['type'] == 'paragraph' && blocks[i + 2]['type'] == 'solution'
        question, solution = blocks.slice(i + 1, 2)
        question['type'] = 'problem_question'
        blocks[i + 1, 2] = [{ 'id' => "#{question['id']}_practice", 'type' => 'problems', 'blocks' => [
          { 'id' => "#{question['id']}_problem", 'type' => 'problem', 'blocks' => [question, solution] }
        ] }]
      end
      i += 1
    end
  end

  def digest(ref)
    Digest::SHA256.hexdigest(File.read(path(ref)))
  end

  def validate_translation(ref, locale)
    original = load(ref)
    translated = load(ref, locale)
    raise "Stale #{locale} translation: #{ref}" unless translated['source_revision'] == digest(ref)
    structure = lambda do |blocks|
      blocks.map { |b| [b['id'], b['type'], b['blocks'] && structure.call(b['blocks'])] }
    end
    raise "Translation structure differs: #{ref}" unless structure.call(original['blocks']) == structure.call(translated['blocks'])
    # Citations and template directives must survive translation unchanged.
    directives = ->(doc) { JSON.generate(doc['blocks']).scan(/\{%.*?%\}/).sort }
    raise "Translation changed citation/template directives: #{ref}" unless directives.call(original) == directives.call(translated)
    compare = lambda do |source_blocks, translated_blocks|
      source_blocks.zip(translated_blocks).each do |source, target|
        structural_attrs = ->(b) { b.fetch('attributes', {}).reject { |name, _| %w[alt title aria-label].include?(name) } }
        raise "Translation changed structural attributes: #{ref}/#{source['id']}" unless structural_attrs.call(source) == structural_attrs.call(target)
        # Inline markup is allowed, but translation must not change destinations,
        # formulas' markup, executable code, or Liquid instructions.
        markup = ->(b) { b.fetch('content', '').scan(/<[^>]+>/).map { |tag| tag.gsub(/\s(?:alt|title|aria-label)="[^"]*"/, '') } }
        raise "Translation changed inline structure: #{ref}/#{source['id']}" unless markup.call(source) == markup.call(target)
        if %w[code script template].include?(source['type'])
          raise "Translation changed executable/template content: #{ref}/#{source['id']}" unless source['content'] == target['content']
        end
        compare.call(source['blocks'], target['blocks']) if source['blocks']
      end
    end
    compare.call(original['blocks'], translated['blocks'])
    translated
  end
end
