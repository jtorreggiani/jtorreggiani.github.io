# Shared reader for substantive checks in other languages; use build semantics.
require 'json'
require_relative 'lib/knowledge_chunks'
locale = ARGV.fetch(0)
raise 'Unsupported locale' unless %w[en es].include?(locale)
puts JSON.generate(KnowledgeChunks.load_catalog(locale))
