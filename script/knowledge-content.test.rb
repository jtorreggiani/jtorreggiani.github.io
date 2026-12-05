# frozen_string_literal: true
require 'minitest/autorun'
require 'yaml'
require_relative 'lib/knowledge_content'

class KnowledgeContentTest < Minitest::Test
  def test_all_content_can_render_and_uses_unique_block_ids
    paths = Dir.glob(File.join(KnowledgeContent::ROOT, '_data/knowledge_content/en/*.json')).reject { |p| File.basename(p) == 'index.json' }
    expected = []
    visit = lambda do |nodes, parent|
      nodes.each do |node|
        ref = [parent, node['slug']].compact.join('/')
        if node['subdisciplines']
          visit.call(node['subdisciplines'], ref)
        elsif node['topics']
          node['topics'].each do |topic|
            topic_ref = ref + '/' + topic['slug']
            expected << KnowledgeContent.path(topic_ref)
            topic.fetch('learning_paths', []).each { |child| expected << KnowledgeContent.path(topic_ref + '/' + child['slug']) }
          end
        end
      end
    end
    visit.call(YAML.load_file(File.join(KnowledgeContent::ROOT, '_data/knowledge.yml')), nil)
    assert_equal expected.sort, paths.sort
    paths.each do |path|
      ref = File.basename(path, '.json').gsub('__', '/')
      html = KnowledgeContent.render(ref)
      assert_includes html, 'knowledge_topic_map.html', ref
      assert_match(/<h2[^>]*>The whole, before the parts<\/h2>/, html, ref)
    end
  end

  def test_translation_preserves_block_structure_and_citation_status
    ref = 'humanities/arts-and-music/music-fundamentals'
    doc = KnowledgeContent.validate_translation(ref, 'es')
    assert_equal 'es', doc['locale']
    assert_includes KnowledgeContent.render(ref, 'es'), 'un pulso común'
  end

  def test_locales_cover_every_shared_template_label
    root = KnowledgeContent::ROOT
    english = JSON.parse(File.read(File.join(root, '_data/knowledge_ui/en.json')))
    spanish = JSON.parse(File.read(File.join(root, '_data/knowledge_ui/es.json')))
    assert_equal english.keys.sort, spanish.keys.sort
    assert_equal english.fetch('review').keys.sort, spanish.fetch('review').keys.sort
    templates = Dir.glob(File.join(root, '{_layouts,_includes,script/templates}/**/*.html'))
    templates.each do |path|
      File.read(path).scan(/kb_ui\.(\w+)/).flatten.uniq.each do |key|
        [english, spanish].each { |labels| refute_nil labels[key], "Missing #{key} in #{path}" }
      end
    end
    %w[previous_item next_item].each do |key|
      assert_includes english.fetch(key), '[item]'
      assert_includes spanish.fetch(key), '[item]'
    end
  end

  def test_introductions_have_comparable_depth_across_page_types_and_languages
    root = KnowledgeContent::ROOT
    count_words = lambda do |text|
      CGI.unescapeHTML(text).gsub(/<[^>]+>|\{%.*?%\}|\{\{.*?\}\}/m, ' ').split.size
    end
    %w[en es].each do |locale|
      range = locale == 'en' ? (60..120) : (60..140)
      overview_count = 0
      tree = if locale == 'en'
        YAML.load_file(File.join(root, '_data/knowledge.yml'))
      else
        JSON.parse(File.read(File.join(root, '_data/knowledge_localized', "#{locale}.json")))
      end
      visit = lambda do |nodes|
        nodes.each do |node|
          if node['subdisciplines'] || node['topics']
            count = count_words.call([node['definition'], node['overview']].join(' '))
            assert_includes range, count, "#{locale}/#{node['slug']}: overview has #{count} words"
            overview_count += 1
          end
          visit.call(node['subdisciplines']) if node['subdisciplines']
        end
      end
      visit.call(tree)
      assert_equal 41, overview_count
      paths = Dir.glob(File.join(root, "_data/knowledge_content/#{locale}/*.json"))
        .reject { |path| File.basename(path) == 'index.json' }
      assert_equal 211, paths.size
      paths.each do |path|
        blocks = JSON.parse(File.read(path)).fetch('blocks')
        opening = blocks.drop(1).take_while { |block| !%w[section_heading template].include?(block['type']) }
        count = count_words.call(opening.map { |block| block.fetch('content', '') }.join(' '))
        assert_includes range, count, "#{path}: introduction has #{count} words"
      end
    end
  end

  def test_invalid_blocks_fail_before_rendering
    assert_raises(RuntimeError) { KnowledgeContent.validate([{'id'=>'x', 'type'=>'unsupported'}], 'fixture') }
    block = {'id'=>'x', 'type'=>'paragraph', 'content'=>'Example'}
    assert_raises(RuntimeError) { KnowledgeContent.validate([block, block.dup], 'fixture') }
  end
end
