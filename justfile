# Install dependencies
install:
    bundle install

# Serve locally with personal review enabled (http://localhost:4077)
start:
    JEKYLL_ENV=development bundle exec jekyll serve --config _config.yml,_config.local.yml

# Build static site to _site/
build:
    JEKYLL_ENV=production bundle exec jekyll build

# Clean generated site files
clean:
    bundle exec jekyll clean

# Build and open in browser
open:
    open http://localhost:4077
    JEKYLL_ENV=development bundle exec jekyll serve --config _config.yml,_config.local.yml

# Regenerate the /knowledge/ page stubs from _data/knowledge.yml
knowledge:
    ruby script/knowledge.rb

# Validate the knowledge taxonomy without writing anything
knowledge-check:
    ruby script/knowledge.rb --check
