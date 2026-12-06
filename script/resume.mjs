// Generate both downloads from the same data and Liquid used by /resume/.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, readFile, writeFile, mkdir, rm, copyFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Display names for the social links; the YAML keys are lowercase slugs.
const NETWORK_NAMES = { linkedin: 'LinkedIn', medium: 'Medium', github: 'GitHub', twitter: 'X (formerly Twitter)' };
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const destination = join(root, 'downloads');
const temp = await mkdtemp(join(tmpdir(), 'website-resume-'));
let browser, server;
try {
  await mkdir(join(root, 'assets/fonts'), { recursive: true });
  for (const weight of [400, 700]) {
    await copyFile(`node_modules/@fontsource/inter/files/inter-latin-${weight}-normal.woff2`, `assets/fonts/inter-${weight}.woff2`);
  }
  await copyFile('node_modules/@fontsource/inter/LICENSE', 'assets/fonts/OFL.txt');
  execFileSync('bundle', ['exec', 'jekyll', 'build', '--destination', temp], {
    stdio: 'inherit', env: { ...process.env, JEKYLL_ENV: 'production' },
  });
  const { site, resume: englishResume, languages } = JSON.parse(execFileSync('ruby', ['-ryaml', '-rjson', '-e',
    'puts JSON.generate({site: YAML.load_file("_config.yml"), resume: YAML.load_file("_data/resume.yml"), languages: YAML.load_file("_data/languages.yml")})'], { encoding: 'utf8' }));
  const base = (site.baseurl || '').replace(/\/$/, '');
  server = createServer(async (request, response) => {
    try {
      let path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      if (base && !path.startsWith(base + '/')) throw new Error('Invalid base path');
      path = path.slice(base.length);
      if (path.endsWith('/')) path += 'index.html';
      const file = resolve(temp, '.' + path);
      if (!file.startsWith(temp + '/')) throw new Error('Invalid path');
      const content = await readFile(file);
      response.setHeader('Content-Type', { '.html': 'text/html; charset=utf-8', '.woff2': 'font/woff2' }[extname(file)] || 'application/octet-stream');
      response.end(content);
    } catch { response.writeHead(404); response.end(); }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  browser = await chromium.launch();
  const page = await browser.newPage();
  const failed = [];
  page.on('requestfailed', request => failed.push(request.url()));
  page.on('response', response => { if (response.status() >= 400) failed.push(response.url()); });
  const englishLabels = JSON.parse(await readFile('_data/site_copy/en.json', 'utf8'));
  for (const language of languages) {
    const suffix = language.default ? '' : '-' + language.code;
    const resume = language.default ? englishResume : JSON.parse(await readFile(`_data/resume_localized/${language.code}.json`, 'utf8'));
    const labels = JSON.parse(await readFile(`_data/site_copy/${language.code}.json`, 'utf8'));
    const label = english => labels[Object.keys(englishLabels).find(key => englishLabels[key] === english)] || english;
    failed.length = 0;
  await page.goto(`http://127.0.0.1:${server.address().port}${base}${language.prefix}/resume/print/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  if (failed.length) throw new Error(`Missing print assets: ${failed.join(', ')}`);
  if (!await page.evaluate(() => document.fonts.check('10.5pt Resume'))) throw new Error('Resume font did not load');
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
  const lines = [site.name, resume.headline, site.email, site.canonical_url,
    ...site.social.map(network => `${NETWORK_NAMES[network.title] ?? network.title}: ${network.url}`), '', label('Summary'), resume.summary, '', label('Core Skills'),
    ...resume.skills.map(skill => `${skill.label}: ${skill.value}`)];
  for (const [key, heading] of [['experience', label('Professional Experience')], ['education', label('Education')]]) {
    lines.push('', heading);
    for (const entry of resume[key]) {
      lines.push('', entry.organization, entry.meta);
      if (entry.url) lines.push(entry.url);
      for (const role of entry.roles) {
        lines.push(role.title);
        if (role.description) lines.push(role.description);
        for (const highlight of role.highlights || []) lines.push(`- ${highlight}`);
      }
    }
  }
  await mkdir(destination, { recursive: true });
  await writeFile(join(destination, `joe-torreggiani-resume${suffix}.pdf`), pdf);
  await writeFile(join(destination, `joe-torreggiani-resume${suffix}.txt`), lines.join('\n') + '\n');
  console.log(`Generated downloads/joe-torreggiani-resume${suffix}.{pdf,txt}`);
  }
} finally {
  await browser?.close();
  if (server) await new Promise(resolve => server.close(resolve));
  await rm(temp, { recursive: true, force: true });
}
