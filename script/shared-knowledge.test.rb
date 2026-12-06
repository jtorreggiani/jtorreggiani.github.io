require 'minitest/autorun'
require 'json'
require 'yaml'
require_relative 'lib/knowledge_chunks'

class SharedKnowledgeTest < Minitest::Test
  def setup
    @catalogs = %w[en es].to_h { |l| [l, JSON.parse(File.read("_data/knowledge_catalog/#{l}.json"))] }
    @registries = %w[en es].to_h { |l| [l, JSON.parse(File.read("_data/knowledge_chunks/#{l}.json"))] }
    @sources = YAML.load_file('_data/knowledge_sources.yml')
  end

  def test_bilingual_references_resolve_without_mutating_authored_data
    original = Marshal.dump(@catalogs)
    KnowledgeChunks.validate_shared(@catalogs, @registries)
    @catalogs.each do |locale, catalog|
      resolved = KnowledgeChunks.resolve(catalog, @registries.fetch(locale))
      KnowledgeChunks.validate(resolved['entries'], @sources, Dir.pwd)
      topics = resolved['entries'].select { |e| e['kind'] == 'topic' }
      shared = topics.flat_map { |t| t['chunks'] }.group_by { |c| c['canonical_id'] }.select { |_, cs| cs.length > 1 }
      assert_equal @registries[locale].keys.sort, shared.keys.sort
      shared.each_value do |chunks|
        assert_equal 1, chunks.map { |c| c.reject { |k, _| %w[id prerequisite_ids].include?(k) } }.uniq.length
        assert_equal chunks.length, chunks.first['review_aliases'].length
      end
      topics.each do |topic|
        raw = catalog['entries'].find { |e| e['id'] == topic['id'] }
        assert_equal raw['chunks'].map { |c| c['id'] }, topic['chunks'].map { |c| c['id'] }
      end
    end
    assert_equal original, Marshal.dump(@catalogs)
  end

  def test_rejects_dangling_references_and_local_content_overrides
    placement = @catalogs['en']['entries'].flat_map { |e| e.fetch('chunks', []) }.find { |c| c['chunk_ref'] }
    original = placement['chunk_ref']
    placement['chunk_ref'] = 'missing'
    assert_raises(RuntimeError) { KnowledgeChunks.resolve(@catalogs['en'], @registries['en']) }
    placement['chunk_ref'] = original
    placement['answer'] = 'A conflicting local definition.'
    assert_raises(RuntimeError) { KnowledgeChunks.resolve(@catalogs['en'], @registries['en']) }
  end

  def test_rejects_translation_drift
    @registries['es'].delete(@registries['es'].keys.first)
    assert_raises(RuntimeError) { KnowledgeChunks.validate_shared(@catalogs, @registries) }
  end

  def test_rejects_duplicate_inline_questions
    catalog = KnowledgeChunks.resolve(@catalogs['en'], @registries['en'])
    topics = catalog['entries'].select { |e| e['kind'] == 'topic' && !e['chunks'].empty? }
    topics[1]['chunks'][0]['question'] = topics[0]['chunks'][0]['question']
    assert_raises(RuntimeError) { KnowledgeChunks.validate(catalog['entries'], @sources, Dir.pwd) }
  end

  def test_distinct_senses_keep_distinct_review_ids
    catalog = KnowledgeChunks.resolve(@catalogs['en'], @registries['en'])
    %w[state parameter function node].each do |id|
      chunks = catalog['entries'].flat_map { |e| e.fetch('chunks', []) }.select { |c| c['id'] == id }
      assert_operator chunks.map { |c| c['canonical_id'] }.uniq.length, :>, 1
    end
  end
end
