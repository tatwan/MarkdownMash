// Questions are centred headings, but code inside them must start at the left
// edge: centring each line hides the indentation, which is meaning in Python.
const assert = require('node:assert/strict');
const fs = require('node:fs');

const styles = fs.readFileSync('public/css/style.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...styles.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selectors, body]) => ({
  selectors: selectors.split(',').map(selector => selector.trim()), body
}));

// Every element a live question or its preview is written into.
const questionElements = [
  ['public/play.html', 'question-text', 'player-question'],
  ['public/present.html', 'question-text', 'presenter-question'],
  ['public/present.html', 'result-question-text', 'presenter-question'],
  ['public/admin.html', 'current-question-text', 'question-text'],
  ['public/admin.html', 'preview-question-text', 'preview-question']
];
for (const [page, id, className] of questionElements) {
  const tag = fs.readFileSync(page, 'utf8').match(new RegExp(`<[^>]*id="${id}"[^>]*>`))?.[0] || '';
  assert.match(tag, new RegExp(`class="[^"]*\\b${className}\\b`), `${page} #${id} no longer has .${className}`);
  const aligned = rules.filter(rule => rule.selectors.includes(`.${className} pre`) && /text-align:/.test(rule.body));
  assert.ok(aligned.length > 0, `code in .${className} is centred with the question`);
  for (const rule of aligned) assert.match(rule.body, /text-align:\s*left/, `code in .${className}`);
}

console.log('Code alignment tests passed');
