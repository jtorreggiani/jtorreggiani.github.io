# Install dependencies
install:
    bundle install

# Serve locally with personal review enabled (http://localhost:4077)
start:
    JEKYLL_ENV=development bundle exec jekyll serve --config _config.yml,_config.local.yml

# Preview production separately from personal review (http://localhost:4078)
preview-production:
    JEKYLL_ENV=production bundle exec jekyll serve --config _config.yml --host 127.0.0.1 --port 4078 --destination _site-production

# Build static site to _site/
build:
    JEKYLL_ENV=production bundle exec jekyll build

# Build and deploy the site to Cloudflare Workers (joetorreggiani.com)
# Check `cf auth whoami` first — this must be the personal account.
deploy: build
    cf auth whoami
    cf deploy

# Clean generated site files
clean:
    bundle exec jekyll clean

# Build and open in browser
open:
    open http://localhost:4077
    JEKYLL_ENV=development bundle exec jekyll serve --config _config.yml,_config.local.yml

# Knowledge is archived until the replacement is ready.
knowledge:
    @echo "Knowledge is archived outside the repo at ~/Organizer/work/personal/archive/knowledge-2026-12-05; generation is paused."

# Validate the knowledge taxonomy without writing anything
knowledge-check:
    ruby script/knowledge.rb --check
    ruby script/site.rb --check

# Validate translation keys and references independently of archived knowledge
translations-check:
    ruby script/check_site_copy.rb

# Regenerate downloadable resumes (first run: npm ci && npx playwright install chromium)
resume:
    npm run resume
