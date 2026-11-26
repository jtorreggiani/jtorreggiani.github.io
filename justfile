# Install dependencies
install:
    bundle install

# Serve locally with live reload (http://localhost:4000)
start:
    bundle exec jekyll serve

# Build static site to _site/
build:
    bundle exec jekyll build

# Clean generated site files
clean:
    bundle exec jekyll clean

# Build and open in browser
open: build
    open http://localhost:4000
    bundle exec jekyll serve

# Regenerate the /knowledge/ page stubs from _data/knowledge.yml
knowledge:
    ruby script/knowledge.rb

# Validate the knowledge taxonomy without writing anything
knowledge-check:
    ruby script/knowledge.rb --check
