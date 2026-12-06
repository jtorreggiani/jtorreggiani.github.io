#!/usr/bin/env ruby
# Validate the lightweight Jekyll translation dictionaries and their consumers.
require 'json'
require 'yaml'

def validate_site_copy(root)
  directory = File.join(root, '_data/site_copy')
  english = JSON.parse(File.read(File.join(directory, 'en.json')))
  languages = YAML.load_file(File.join(root, '_data/languages.yml'))
  languages.each do |language|
    code = language.fetch('code')
    copy = JSON.parse(File.read(File.join(directory, "#{code}.json")))
    missing = english.keys - copy.keys
    extra = copy.keys - english.keys
    abort "Site copy #{code}: missing #{missing.join(', ')}; unknown #{extra.join(', ')}" unless missing.empty? && extra.empty?
    copy.each do |key, value|
      abort "Use a semantic site copy key: #{key}" unless key.match?(/\A[a-z][a-z0-9]*(?:_[a-z0-9]+)*\z/) && !key.match?(/\Atext_[a-f0-9]+\z/)
      abort "Empty or invalid site copy: #{code}.#{key}" unless value.is_a?(String) && !value.strip.empty?
    end
    reviewed = File.join(directory, "reviewed_#{code}.json")
    next unless File.file?(reviewed)
    unknown = JSON.parse(File.read(reviewed)).keys - english.keys
    abort "Unknown reviewed site copy keys: #{unknown.join(', ')}" unless unknown.empty?
  end
  patterns = %w[*.html _includes/**/*.html _layouts/**/*.html _posts/*.md es/**/*.html]
  patterns.flat_map { |pattern| Dir.glob(File.join(root, pattern)) }.uniq.each do |path|
    File.read(path).scan(/(?<![\w.])site_copy\.([a-zA-Z0-9_]+)/).flatten.each do |key|
      abort "Unknown site copy key #{key} in #{path}" unless english.key?(key)
    end
  end
end

if $PROGRAM_NAME == __FILE__
  validate_site_copy(File.expand_path('..', __dir__))
  puts 'Site copy keys, translations, and template references are valid.'
end
