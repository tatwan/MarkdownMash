// On a phone the editor's Preview and launch buttons stay at the bottom of the
// screen, in the same bar as the live room's buttons.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, 'public', file), 'utf8');
const css = read('css/style.css').replace(/\/\*[\s\S]*?\*\//g, '');
const adminJs = read('js/admin.js');
const adminHtml = read('admin.html');

// Every rule for a selector inside the media blocks that start with `query`.
const rules = (query, selector) => css.split('@media ')
  .filter(block => block.startsWith(`${query} {`))
  .flatMap(block => [...block.matchAll(/([^{}]+)\{([^{}]*)\}/g)])
  .filter(([, selectors]) => selectors.split(/,(?![^(]*\))/).some(one => one.trim() === selector))
  .map(([, , body]) => body).join('\n');
const PHONE = '(max-width: 780px), (max-width: 960px) and (max-height: 500px)';

// Reading and focus order: the way out, Preview, launch. Only the last two are in the bar.
assert.match(adminHtml, /class="builder-actions"[\s\S]*?id="cancel-studio-btn"[\s\S]*?class="builder-launch"[\s\S]*?id="preview-btn"[\s\S]*?id="upload-btn"[\s\S]*?<\/div>/);

// One bar, shared with the live room.
const bar = rules(PHONE, '.builder-launch');
assert.match(bar, /position:\s*fixed/);
assert.match(bar, /env\(safe-area-inset-bottom\)/);
assert.equal(bar.match(/position:\s*fixed[\s\S]*?border-top[^;]*;/)[0],
  rules(PHONE, '.control-dock .quiz-controls').match(/position:\s*fixed[\s\S]*?border-top[^;]*;/)[0]);
assert.match(rules(PHONE, '#upload-section'), /padding-bottom:/, 'the end of the page clears the bar');
assert.match(rules(PHONE, 'html:has(#upload-section:not(.hidden))'), /scroll-padding-bottom:/, 'keyboard focus clears the bar');

// The bar gives its place back to an on-screen keyboard and on a very low screen.
assert.match(rules(PHONE, 'html.keyboard-open .builder-launch'), /position:\s*static/);
assert.match(rules('(max-height: 300px)', '.builder-launch'), /position:\s*static/);
assert.match(adminJs, /visualViewport/);

// On a desktop the wrapper is not there for the layout.
assert.match(css.slice(0, css.indexOf('@media (max-width: 780px)')), /\.builder-launch\s*\{\s*display:\s*contents;/);

// A launch that fails or has nothing to open is explained where the host can see it.
const launch = adminJs.slice(adminJs.indexOf("uploadBtn.addEventListener('click'"), adminJs.indexOf('// Preview Logic'));
assert.match(launch, /quizMarkdown\.focus\(/);
assert.match(launch, /uploadStatus\.scrollIntoView\(/);

console.log('Phone editor launch tests passed');
