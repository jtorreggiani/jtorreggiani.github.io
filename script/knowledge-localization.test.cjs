// Run after a development build. Check all registered locales, not a sample-only rollout.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const routes = JSON.parse(fs.readFileSync('_data/site_routes.json'));
const knowledge = JSON.parse(fs.readFileSync('_data/knowledge_routes.json'));
const languages = Object.keys(routes['/']);
const read = url => new JSDOM(fs.readFileSync('_site' + url + 'index.html', 'utf8'), {
  url: 'https://example.test' + url, runScripts: 'outside-only'
});
let checked=0;
for (const [canonical, entries] of Object.entries(routes)) {
  assert.deepEqual(Object.keys(entries).sort(),languages.slice().sort());
  for (const [locale,url] of Object.entries(entries)) {
    const dom=read(url),d=dom.window.document;
    assert.equal(d.documentElement.lang,locale,url);
    if(canonical!=='/resume/print/') {
      assert.equal(d.querySelector('link[rel="canonical"]').href,'https://joetorreggiani.com'+url);
      const select=d.querySelector('#language-select');
      assert.ok(select,url);
      assert.equal(select.value,url);
      assert.equal(select.options.length,languages.length);
      for(const option of select.options) {
        assert.equal(option.disabled,false,url);
        assert.equal(option.value,entries[option.lang]);
        assert.ok(fs.existsSync('_site'+option.value+'index.html'));
      }
      assert.equal(select.closest('.nav-actions').querySelector('.theme-toggle')!==null,true);
      for(const code of languages) assert.equal(d.querySelector(`link[hreflang="${code}"]`).href,'https://joetorreggiani.com'+entries[code]);
      if(locale==='es') {
        for(const a of d.querySelectorAll('#main-content a[href^="/knowledge/"]')) assert.fail('English knowledge link on '+url+': '+a.href);
      }
      assert.doesNotMatch(d.querySelector('main').textContent,/kb_ui\.|site_copy\.|\{% include/);
    }
    dom.window.close();checked++;
  }
}
for(const code of languages) assert.equal(Object.keys(knowledge[code]).length,253);
const landing=read('/es/knowledge/'),ld=landing.window.document;
assert.equal(ld.querySelector('h1').textContent,'Conocimiento');
assert.equal(ld.querySelectorAll('.discipline-card-topics').length,6);
assert.match(ld.querySelector('#disciplines').textContent,/Estadística y probabilidad/);
assert.match(ld.querySelector('#foundations').textContent,/Pensamiento crítico/);
assert.doesNotMatch(ld.querySelector('main').textContent,/Formal Sciences|Assessing arguments|Contenido en inglés|solo están disponibles/);
landing.window.close();
const music=read('/es/knowledge/humanities/arts-and-music/music-fundamentals/');
const md=music.window.document;
assert.equal(md.querySelector('h1').textContent,'Fundamentos de la música');
md.querySelector('dialog').showModal=function(){this.open=true;};
music.window.eval(fs.readFileSync('js/knowledge-review.js','utf8'));
assert.match(md.querySelector('.review-eligibility').textContent,/No hay elementos listos para repasar/);
assert.equal(md.querySelectorAll('.item-trigger').length,0);
music.window.close();
const overview=read('/es/knowledge/humanities/');const w=overview.window,d=w.document;
w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
w.HTMLElement.prototype.scrollIntoView=function(){};
const englishKey='knowledge-review:v2:/knowledge/humanities/';w.localStorage.setItem(englishKey,'{"existing":"English history"}');
w.eval(fs.readFileSync('js/knowledge-review.js','utf8'));
d.querySelector('[data-review-start="all"]').click();d.querySelector('[data-review-reveal]').click();d.querySelector('[data-review-grade="good"]').click();
assert.equal(w.localStorage.getItem(englishKey),'{"existing":"English history"}');
assert.equal(Object.keys(JSON.parse(w.localStorage.getItem('knowledge-review:v2:/es/knowledge/humanities/'))).length,1);
overview.window.close();
console.log(`Verified ${checked} pages: complete language routes, select, metadata, localized navigation and separate review history.`);
