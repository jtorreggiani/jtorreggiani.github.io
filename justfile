# Install dependencies
install:
    bundle install

# Serve locally (http://localhost:4077)
start:
    JEKYLL_ENV=development bundle exec jekyll serve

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
    JEKYLL_ENV=development bundle exec jekyll serve

# Validate localized pages, route index, and translation dictionaries
check:
    ruby script/site.rb --check

# Regenerate downloadable resumes (first run: npm ci && npx playwright install chromium)
resume:
    npm run resume
