// On a phone the host's live buttons stay at the bottom of the screen, and the
// quiz comes before the join code once it has started.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, 'public', file), 'utf8');
const css = read('css/style.css');
const adminJs = read('js/admin.js');
const adminHtml = read('admin.html');

// Every rule inside `@media (max-width: 780px)`, with comments removed.
const phone = css.replace(/\/\*[\s\S]*?\*\//g, '').split('@media ')
  .filter(block => block.startsWith('(max-width: 780px)')).join('\n');
const rule = selector => {
  const found = [...phone.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, selectors]) => selectors.split(',').some(one => one.trim() === selector));
  assert.ok(found.length, `${selector} needs a phone rule`);
  return found.map(([, , body]) => body).join('\n');
};

const bar = rule('.control-dock .quiz-controls');
assert.match(bar, /position:\s*fixed/);
assert.match(bar, /bottom:\s*0/);
for (const side of ['bottom', 'left', 'right']) {
  assert.match(bar, new RegExp(`env\\(safe-area-inset-${side}\\)`), `the bar respects the ${side} safe area`);
}
// A backdrop filter on the parent would pin the bar to the card instead of the screen.
assert.match(rule('.control-dock'), /backdrop-filter:\s*none/);
assert.match(rule('.live-workspace'), /padding-bottom:/, 'the end of the page clears the bar');
assert.match(rule('html:has(.live-workspace:not(.hidden))'), /scroll-padding-bottom:/, 'keyboard focus clears the bar');
assert.match(rule('.live-workspace:has(#start-btn.hidden) .live-side-column'), /order:\s*0/, 'after Start the quiz comes first');

// The toolbar stacks on a phone, where a flex-basis is a height.
assert.match(rule('.builder-toolbar > div:first-child'), /flex:\s*0 1 auto/);

// The script and the stylesheet agree on what a phone is, on its side too.
const query = '(max-width: 780px), (max-width: 960px) and (max-height: 500px)';
assert.ok(css.includes(`@media ${query} {`));
assert.ok(adminJs.includes(`window.matchMedia('${query}')`));

// The bar is part of the live controls and lies under every dialog.
assert.match(adminHtml, /id="controls-section"[\s\S]*class="quiz-controls"[\s\S]*id="start-btn"[\s\S]*id="next-btn"/);
assert.ok(Number(bar.match(/z-index:\s*(\d+)/)[1]) < 100, 'below the header and the dialogs');

// A press brings the step it opened into view. Autopilot never moves the page.
assert.match(adminJs, /function showPressedStep\(/);
for (const event of ['quiz_started', 'section_started', 'question_started', 'quiz_ended']) {
  const from = adminJs.indexOf(`socket.on('${event}'`);
  assert.match(adminJs.slice(from, adminJs.indexOf('\n  });', from)), /showPressedStep\(/, event);
}

console.log('Phone live controls tests passed');
