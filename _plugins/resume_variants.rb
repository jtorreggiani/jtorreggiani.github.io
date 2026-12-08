# Build the tailored résumé versions in memory: one source of facts, many routes.
#
# Resolution lives in script/lib/resume_variants.rb so script/resume.mjs renders the
# same documents into downloads/. Highlights carrying `except:`/`versions:` are
# flattened to plain strings here — including for the untailored /resume/ — so the
# Liquid templates never have to know a variant exists.
require_relative '../script/lib/resume_variants'

module ResumeVariantPages
  class Generator < Jekyll::Generator
    safe true
    priority :normal

    def generate(site)
      base = site.data.fetch('resume')
      site.data['resume'] = ResumeVariants.resolve(base)
      specs = ResumeVariants.load_specs(site.source)
      site.data['resume_variants'] = specs.to_h { |spec| [spec.fetch('slug'), ResumeVariants.resolve(base, spec)] }

      specs.each do |spec|
        slug = spec.fetch('slug')
        add_page(site, "/resume/#{slug}/", 'index.html', spec,
          'layout' => 'base', 'title' => spec.fetch('title'), 'description' => spec.fetch('description'),
          'content' => "{% include resume-content.html %}\n")
        add_page(site, "/resume/#{slug}/print/", 'index.html', spec,
          'layout' => nil, 'content' => "{% include resume-print-document.html %}\n")
      end
    end

    private

    # Tailored versions are for applications, not search results: noindex keeps them
    # from competing with /resume/, which stays the canonical résumé in both languages.
    def add_page(site, url, name, spec, data)
      page = Jekyll::PageWithoutAFile.new(site, site.source, url.delete_prefix('/'), name)
      page.content = data.delete('content')
      page.data.merge!(data.merge('lang' => 'en', 'permalink' => url,
        'noindex' => true, 'resume_variant' => spec.fetch('slug')))
      site.pages << page
    end
  end
end
