# Build catalog landing pages in memory: content stays in data, markup in one layout.
module KnowledgeCatalog
  class Generator < Jekyll::Generator
    safe true
    priority :normal

    def generate(site)
      site.data.fetch('knowledge_catalog').each do |locale, catalog|
        prefix = locale == 'en' ? '' : "/#{locale}"
        catalog.fetch('entries').select { |entry| %w[discipline group subdiscipline collection].include?(entry['kind']) }.each do |entry|
          url = "#{prefix}/knowledge/#{entry.fetch('id')}/"
          site.data['knowledge_routes'][locale][entry.fetch('id')] = url
          canonical = "/knowledge/#{entry.fetch('id')}/"
          site.data['site_routes'][canonical] ||= {}
          site.data['site_routes'][canonical][locale] = url
          page = Jekyll::PageWithoutAFile.new(site, site.source, url.delete_prefix('/'), 'index.html')
          page.content = ''
          page.data.merge!('layout' => 'knowledge_index', 'lang' => locale,
            'title' => entry.fetch('title'), 'description' => entry.fetch('summary'),
            'knowledge_ref' => entry.fetch('id'), 'catalog_scope' => entry.fetch('id'),
            'permalink' => url)
          site.pages << page
        end
      end
    end
  end
end
