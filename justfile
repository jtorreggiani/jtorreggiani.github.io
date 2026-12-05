# Install dependencies
install:
    bundle install

# Serve locally with personal review enabled (http://localhost:4077)
start: knowledge
    JEKYLL_ENV=development bundle exec jekyll serve --config _config.yml,_config.local.yml

# Preview production separately from personal review (http://localhost:4078)
preview-production: knowledge
    JEKYLL_ENV=production bundle exec jekyll serve --config _config.yml --host 127.0.0.1 --port 4078 --destination _site-production

# Build static site to _site/
build: knowledge
    JEKYLL_ENV=production bundle exec jekyll build

# Clean generated site files
clean:
    bundle exec jekyll clean

# Build and open in browser
open: knowledge
    open http://localhost:4077
    JEKYLL_ENV=development bundle exec jekyll serve --config _config.yml,_config.local.yml

# Regenerate English and Spanish pages from taxonomy, content, and templates
knowledge:
    ruby script/knowledge.rb
    ruby script/site.rb

# Validate the knowledge taxonomy without writing anything
knowledge-check:
    ruby script/knowledge.rb --check
    ruby script/site.rb --check

# Regenerate downloadable resumes (first run: npm ci && npx playwright install chromium)
resume:
    npm run resume
