# Build catalog landing pages in memory: content stays in data, markup in one layout.
require_relative '../script/lib/knowledge_chunks'
module KnowledgeCatalog
  class Generator < Jekyll::Generator
    safe true
    priority :normal

    def generate(site)
      # Keep authored catalogs separate from the resolved presentation data.
      raw_catalogs = site.data.fetch('knowledge_catalog')
      registries = site.data.fetch('knowledge_chunks')
      KnowledgeChunks.validate_shared(raw_catalogs, registries)
      site.data['knowledge_resolved_catalog'] = {}
      raw_catalogs.each do |locale, raw_catalog|
        catalog = KnowledgeChunks.resolve(raw_catalog, registries.fetch(locale))
        site.data['knowledge_resolved_catalog'][locale] = catalog
        # Derived search records are rebuilt on every incremental build.
        catalog.fetch('entries').reject! { |entry| entry['kind'] == 'chunk' }
        KnowledgeChunks.validate(catalog.fetch('entries'), site.data.fetch('knowledge_sources'), site.source)
        prefix = locale == 'en' ? '' : "/#{locale}"
        catalog.fetch('entries').select { |entry| %w[discipline group subdiscipline collection topic].include?(entry['kind']) }.each do |entry|
          url = "#{prefix}/knowledge/#{entry.fetch('id')}/"
          site.data['knowledge_routes'][locale][entry.fetch('id')] = url
          canonical = "/knowledge/#{entry.fetch('id')}/"
          site.data['site_routes'][canonical] ||= {}
          site.data['site_routes'][canonical][locale] = url
          page = Jekyll::PageWithoutAFile.new(site, site.source, url.delete_prefix('/'), 'index.html')
          page.content = ''
          page.data.merge!('layout' => entry['kind'] == 'topic' ? 'knowledge_topic' : 'knowledge_index', 'lang' => locale,
            'title' => entry.fetch('title'), 'description' => entry.fetch('summary'),
            'knowledge_ref' => entry.fetch('id'), 'catalog_scope' => entry.fetch('id'),
            'permalink' => url)
          site.pages << page
        end
        chunks = catalog.fetch('entries').select { |entry| entry['kind'] == 'topic' }.flat_map do |topic|
          topic.fetch('chunks').map { |chunk| KnowledgeChunks.search_record(topic, chunk, catalog.fetch('chunk_types')) }
        end
        catalog['entries'].concat(chunks)
      end
    end
  end
end
