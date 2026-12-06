require 'minitest/autorun'
require 'json'
require 'yaml'
require_relative 'lib/knowledge_chunks'

class KnowledgeChunksTest < Minitest::Test
  def setup
    @catalog = JSON.parse(File.read('_data/knowledge_catalog/en.json'))
    @entries = @catalog.fetch('entries')
    @sources = YAML.load_file('_data/knowledge_sources.yml')
    @topic = @entries.find { |e| e['kind'] == 'topic' && !e['chunks'].empty? }
  end

  def validate
    KnowledgeChunks.validate(@entries, @sources, Dir.pwd)
  end

  def test_all_topics_define_ordered_chunks_with_matching_translation_ids
    spanish = JSON.parse(File.read('_data/knowledge_catalog/es.json'))
    validate
    KnowledgeChunks.validate(spanish['entries'], @sources, Dir.pwd)
    topics = @entries.select { |e| e['kind'] == 'topic' }
    assert_equal 191, topics.length
    topics.each do |topic|
      translated = spanish['entries'].find { |e| e['id'] == topic['id'] }
      assert_equal topic['chunks'].map { |c| [c['id'], c['type']] }, translated['chunks'].map { |c| [c['id'], c['type']] }
    end
  end

  def test_rejects_missing_answers_duplicate_ids_unknown_sources_and_missing_alt_text
    original = Marshal.dump(@entries)
    [-> { @topic['chunks'][1].delete('answer') },
     -> { @topic['chunks'][1]['id'] = @topic['chunks'][0]['id'] },
     -> { @topic['chunks'][0]['source_ids'] = ['not-a-source'] },
     -> { @topic['chunks'].find { |c| c['type'] == 'image' }.delete('alt') },
     -> { @topic['chunks'].find { |c| c['type'] == 'cloze' }['text'] = 'No blank marker' },
     -> { @topic['chunks'][0].delete('answer') }].each do |mutate|
      mutate.call
      assert_raises(RuntimeError) { validate }
      @entries = Marshal.load(original)
      @topic = @entries.find { |e| e['kind'] == 'topic' && !e['chunks'].empty? }
    end
  end

  def test_search_points_to_chunk_not_a_separate_page
    chunk = @topic['chunks'].find { |c| c['id'] == 'place-value' }
    record = KnowledgeChunks.search_record(@topic, chunk, @catalog['chunk_types'])
    assert_equal @topic['url'] + '#chunk-place-value', record['url']
    assert_equal @topic['id'], record['parent_id']
    assert_equal chunk['question'], record['title']
    assert_equal '', record['summary']
    assert_includes record['keywords'], chunk['answer']
  end

  def test_prerequisites_must_be_distinct_earlier_cards
    first, second = @topic['chunks'].first(2)
    [nil, 'not-an-array', ['unknown'], [second['id']], [first['id']]].each do |invalid|
      first['prerequisite_ids'] = invalid
      assert_raises(RuntimeError) { validate }
    end
    first['prerequisite_ids'] = []
    second['prerequisite_ids'] = [first['id'], first['id']]
    assert_raises(RuntimeError) { validate }
    second['prerequisite_ids'] = [first['id']]
    validate
    @topic['chunks'][0], @topic['chunks'][1] = second, first
    assert_raises(RuntimeError) { validate }
  end

  def test_every_chunk_type_requires_an_explicit_question
    @topic['chunks'].each do |chunk|
      question = chunk.delete('question')
      assert_raises(RuntimeError, chunk['type']) { validate }
      chunk['question'] = question
    end
  end
end
