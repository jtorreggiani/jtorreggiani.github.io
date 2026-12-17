# Resolve the tailored résumé versions from one source of truth.
#
# `_data/resume.yml` holds every fact; `_data/resume_variants.yml` only says which
# of those facts each version leads with. Resolution happens here — in Ruby, shared
# by the Jekyll plugin and script/resume.mjs — so the resolved document handed to
# Liquid is plain strings and the templates stay variant-agnostic.
require 'yaml'

module ResumeVariants
  Error = Class.new(StandardError)

  # Keys a variant may override. Anything else in the spec is a typo.
  SPEC_KEYS = %w[slug label title description headline summary skills experience community_first].freeze

  def self.load_base(root)
    YAML.load_file(File.join(root, '_data/resume.yml'))
  end

  def self.load_specs(root)
    specs = YAML.load_file(File.join(root, '_data/resume_variants.yml'))
    raise Error, 'resume_variants.yml must be a list of variants' unless specs.is_a?(Array)
    slugs = specs.map { |spec| spec['slug'] }
    raise Error, "Variants need unique slugs: #{slugs.inspect}" unless slugs.compact.uniq.length == specs.length
    specs.each do |spec|
      unknown = spec.keys - SPEC_KEYS
      raise Error, "Unknown keys in variant #{spec['slug']}: #{unknown.join(', ')}" unless unknown.empty?
      %w[slug label title description headline summary].each do |key|
        raise Error, "Variant #{spec['slug'] || '(unnamed)'} is missing #{key}" if spec[key].to_s.empty?
      end
    end
    specs
  end

  # Resolve every version at once, keyed by slug, plus the untailored document
  # under `nil`-equivalent key 'full' for callers that want it alongside.
  def self.resolve_all(root)
    base = load_base(root)
    load_specs(root).to_h { |spec| [spec.fetch('slug'), resolve(base, spec)] }
  end

  # `spec` nil resolves the full résumé: every highlight, base ordering.
  def self.resolve(base, spec = nil)
    slug = spec && spec.fetch('slug')
    document = {
      'headline' => (spec && spec['headline']) || base.fetch('headline'),
      'summary' => (spec && spec['summary']) || base.fetch('summary'),
      'skills' => select_skills(base.fetch('skills'), spec),
      'experience' => select_experience(base.fetch('experience'), spec, slug),
      'community' => base.fetch('community').map { |entry| flatten_entry(entry, slug) },
      'education' => base.fetch('education').map { |entry| flatten_entry(entry, slug) },
    }
    document.merge!('slug' => slug, 'label' => spec.fetch('label'), 'title' => spec.fetch('title'),
      'description' => spec.fetch('description'),
      'community_first' => spec['community_first'] ? true : false) if spec
    document
  end

  # A listed skill group is a base label, or a mapping `{label:, as:}` that keeps
  # the base group's contents under a title that fits the version.
  def self.select_skills(skills, spec)
    listed = spec && spec['skills']
    return skills.map(&:dup) unless listed
    listed.map do |entry|
      label, title = skill_label(entry, spec)
      group = skills.find { |skill| skill['label'] == label }&.dup ||
        (raise Error, "Variant #{spec['slug']} lists unknown skill group: #{label}")
      group.merge('label' => title)
    end
  end

  def self.skill_label(entry, spec)
    return [entry, entry] if entry.is_a?(String)
    unknown = entry.keys - %w[label as]
    raise Error, "Unknown skill keys in variant #{spec['slug']}: #{unknown.join(', ')}" unless unknown.empty?
    label = entry['label'] or raise Error, "Skill group mapping is missing label: #{entry.inspect}"
    [label, entry['as'] || label]
  end

  def self.select_experience(experience, spec, slug)
    organizations = spec && spec['experience']
    entries = if organizations
      organizations.map do |organization|
        experience.find { |entry| entry['organization'] == organization } ||
          (raise Error, "Variant #{slug} lists unknown organization: #{organization}")
      end
    else
      experience
    end
    entries.map { |entry| flatten_entry(entry, slug) }
  end

  # Highlights are plain strings, or a mapping carrying `versions`/`except` so a
  # bullet can sit out the versions it does not serve. The resolved entry always
  # comes back as strings.
  def self.flatten_entry(entry, slug)
    resolved = entry.dup
    resolved['roles'] = entry.fetch('roles').map do |role|
      next role.dup unless role['highlights']
      role.dup.merge('highlights' => role.fetch('highlights').filter_map { |highlight| flatten_highlight(highlight, slug) })
    end
    resolved
  end

  def self.flatten_highlight(highlight, slug)
    return highlight if highlight.is_a?(String)
    unknown = highlight.keys - %w[text versions except]
    raise Error, "Unknown highlight keys: #{unknown.join(', ')}" unless unknown.empty?
    text = highlight['text'] or raise Error, "Highlight mapping is missing text: #{highlight.inspect}"
    return text if slug.nil?
    return nil if highlight['versions'] && !highlight.fetch('versions').include?(slug)
    return nil if highlight['except']&.include?(slug)
    text
  end
end
