// Beside the join code, the host's live buttons take a line of their own when
// they do not fit next to the switches. They used to leave their card.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, 'public', 'css', 'style.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

// The rules that apply on a screen of this size, in the order of the file.
const applies = (query, width, height) => query.split(',').some(one => [...one.matchAll(/\(([^)]*)\)/g)].every(([, feature]) => {
  const [, limit, side, px] = feature.match(/^(min|max)-(width|height):\s*(\d+)px$/) || [];
  if (!limit) return false; // reduced motion and the like
  const size = side === 'width' ? width : height;
  return limit === 'min' ? size >= Number(px) : size <= Number(px);
}));
const rules = [];
for (let at = 0, media = null; at < css.length;) {
  const open = css.indexOf('{', at);
  const close = css.indexOf('}', at);
  if (close === -1) break;
  if (open === -1 || close < open) { media = null; at = close + 1; continue; }
  const head = css.slice(at, open).trim();
  if (head.startsWith('@media')) { media = head.slice(6); at = open + 1; continue; }
  rules.push({ media, selectors: head.split(',').map(one => one.trim()), body: css.slice(open + 1, close) });
  at = close + 1;
}
const value = (selector, property, width, height) => rules
  .filter(rule => rule.selectors.includes(selector) && (!rule.media || applies(rule.media, width, height)))
  .flatMap(rule => [...rule.body.matchAll(new RegExp(`(?:^|[;\\s])${property}:\\s*([^;]+)`, 'g'))].map(([, found]) => found.trim())).pop();

assert.equal(value('.control-dock', 'position', 1024, 768), 'sticky', 'the test reads the stylesheet');
assert.equal(value('.control-dock', 'position', 390, 844), 'static', 'the test reads the phone rules');

for (const [width, height] of [[781, 1024], [820, 1180], [960, 501], [961, 500], [1024, 768], [1040, 800], [1041, 800], [1119, 800], [1180, 820], [1280, 720], [1340, 800], [1365, 768]]) {
  const size = `${width}x${height}`;
  assert.equal(value('.control-dock', 'flex-wrap', width, height), 'wrap', `${size}: the buttons can take their own line`);
  assert.equal(value('.control-dock', 'justify-content', width, height), 'flex-start', `${size}: the switches stay together`);
  assert.equal(value('.control-dock .quiz-controls', 'margin-inline-start', width, height), 'auto', `${size}: the buttons stay at the end of the line`);
}

// A wide screen has room for one line, and a phone has its bar: both as before.
for (const [width, height] of [[1366, 768], [1440, 900], [780, 1024], [390, 844], [844, 390], [960, 500]]) {
  const size = `${width}x${height}`;
  assert.equal(value('.control-dock', 'flex-wrap', width, height), undefined, size);
  assert.equal(value('.control-dock .quiz-controls', 'margin-inline-start', width, height), undefined, size);
}

console.log('Live controls width tests passed');
