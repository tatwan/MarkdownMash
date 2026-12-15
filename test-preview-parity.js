// The participant preview must look like the player. It uses the player's own
// classes; only its phone size needs a copy of the player's phone rules, because
// the preview sits in a wide window where those media queries do not apply.
const assert = require('node:assert/strict');
const fs = require('node:fs');

const styles = fs.readFileSync('public/css/style.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const adminHtml = fs.readFileSync('public/admin.html', 'utf8');
const PHONE_WIDTH = 390;

// Flat list of { media, selectors, declarations } in source order.
const rules = [];
let media = null;
for (const [, query, selectors, body] of styles.matchAll(/@media([^{]+)\{|([^{}@]+)\{([^{}]*)\}|\}/g)) {
  if (query) media = query.trim();
  else if (selectors === undefined) media = null;
  else rules.push({ media, selectors: selectors.split(',').map(s => s.trim()), body });
}

function declarations(list) {
  const result = {};
  for (const { body } of list) {
    for (const line of body.split(';')) {
      const at = line.indexOf(':');
      if (at > 0) result[line.slice(0, at).trim()] = line.slice(at + 1).trim().replace(/\s+/g, ' ');
    }
  }
  return result;
}

const appliesToPhone = query => {
  const width = query?.match(/^\(max-width:\s*(\d+)px\)$/);
  return Boolean(width) && Number(width[1]) >= PHONE_WIDTH;
};

// Follow the page while a phone scrolls, or the pieces of it the preview frames itself.
const PLAYER_ONLY = new Set(['position', 'top', 'z-index', 'backdrop-filter']);

for (const selector of [
  '.player-header', '.player-qnum', '.player-score', '.player-timer-ring', '.timer-text', '.player-question',
  '.player-question pre', '.player-options', '.player-option', '.player-option .option-letter',
  '.player-option .option-text', '.section-intro-card', '.section-intro-title'
]) {
  const live = declarations(rules.filter(rule => appliesToPhone(rule.media) && rule.selectors.includes(selector)));
  const preview = declarations(rules.filter(rule => !rule.media && rule.selectors.includes(`.preview-device-phone ${selector}`)));
  for (const name of PLAYER_ONLY) delete live[name];
  assert.ok(Object.keys(live).length > 0, `${selector} has no phone rule to compare`);
  assert.deepEqual(preview, live, `the phone preview's ${selector} differs from the player's`);
}

// Outside the phone size, the preview only marks the answer; it never restyles a question.
for (const rule of rules) {
  for (const selector of rule.selectors) {
    assert.doesNotMatch(selector, /^\.preview-(question|timer-ring|player-header|options)\b(?!-)/,
      `${selector} restyles the preview away from the player`);
  }
}

// Viewport units would follow the host's window instead of the previewed screen.
for (const rule of rules.filter(({ selectors }) => selectors.some(s => /^\.(player-|section-intro-)/.test(s)))) {
  for (const [name, value] of Object.entries(declarations([rule]))) {
    if (name === 'width' || name === 'max-width') continue;
    assert.doesNotMatch(value, /(?<!, )\b\d[\d.]*vw/, `${rule.selectors} ${name}: use --player-vw`);
  }
}

assert.ok(adminHtml.includes('/js/preview-size.js'), 'the desktop preview is scaled from a real screen width');
for (const className of ['player-header', 'player-timer-ring', 'player-question', 'player-options', 'section-intro-card']) {
  const preview = adminHtml.slice(adminHtml.indexOf('id="preview-device"'));
  assert.match(preview, new RegExp(`class="[^"]*\\b${className}\\b`), `the preview uses .${className}`);
}

console.log('Preview parity tests passed');
