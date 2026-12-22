// On the projector, a question with code, a table, a picture or a case study
// keeps its answers on the screen: the timer moves to the top bar and the
// material is sized to fit. A short question is left alone.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, 'public', file), 'utf8');
const css = read('css/style.css').replace(/\/\*[\s\S]*?\*\//g, '');
const presentJs = read('js/present.js');

const blocks = query => css.split('@media ').filter(block => block.startsWith(`${query} {`))
  .map(block => block.slice(0, block.indexOf('\n}'))).join('\n');
const rule = (source, selector) => {
  const at = source.indexOf(`${selector} {`);
  assert.ok(at >= 0, `missing rule: ${selector}`);
  return source.slice(at, source.indexOf('}', at));
};
const WIDE = blocks('(min-width: 621px)');
const LOW = blocks('(min-width: 621px) and (max-height: 820px)');

// The timer and "Everyone's in!" share one place in the top bar, so nothing
// below moves when the last answer arrives.
const inBar = rule(WIDE, '.question-with-material > :is(.presenter-timer-ring, .presenter-all-answered)');
assert.match(inBar, /grid-row:\s*1;/);
assert.match(inBar, /grid-column:\s*2;/);
assert.match(rule(WIDE, '.question-with-material > .presenter-header'), /grid-row:\s*1;/);

// Code is as large as fits, and never under 24 px.
const code = '.question-with-material #question-text pre:not(.mermaid-diagram pre)';
assert.match(rule(WIDE, code), /font-size:\s*clamp\(1\.75rem,[^;]*--code-lines[^;]*2\.25rem\)/);
assert.match(rule(LOW, code), /font-size:\s*clamp\(1\.5rem,[^;]*--code-lines[^;]*2\.25rem\)/);
for (const block of [WIDE, LOW]) assert.match(rule(block, '.question-with-material :is(.markdown-image, .mermaid-image)'), /max-height:[^;]*100dvh/);

// Every rule of this layout needs the class, so a short question cannot change.
for (const block of [WIDE, LOW]) {
  for (const [, selector] of block.slice(block.indexOf('{') + 1).matchAll(/([^{}]+)\{[^{}]*\}/g)) {
    if (/presenter-|question-text/.test(selector)) assert.match(selector, /question-with-material/, selector.trim());
  }
}

// The class is set for each question, after its text and case are drawn.
const started = presentJs.slice(presentJs.indexOf("socket.on('question_started'"), presentJs.indexOf("socket.on('answer_received'"));
assert.ok(started.indexOf('fitQuestionMaterial()') > started.indexOf('MarkdownMashReferences.render('));

const source = presentJs.slice(presentJs.indexOf('const QUESTION_MATERIAL'));
const section = { classes: {}, props: {} };
section.classList = { toggle: (name, on) => { section.classes[name] = on; } };
section.style = { setProperty: (name, value) => { section.props[name] = value; } };
let material = null;
let blocksOfCode = [];
const references = { hidden: true };
const { QUESTION_MATERIAL, fitQuestionMaterial } = new Function('questionSection', 'questionText', 'questionReferences',
  `${source.slice(0, source.indexOf('\n}\n') + 2)}; return { QUESTION_MATERIAL, fitQuestionMaterial };`)(
  section, { querySelector: () => material, querySelectorAll: () => blocksOfCode }, references);
for (const tag of ['pre', 'table', 'img', 'blockquote', 'ul', 'ol', '.katex-display']) assert.ok(QUESTION_MATERIAL.split(', ').includes(tag), tag);

fitQuestionMaterial();
assert.equal(section.classes['question-with-material'], false, 'a short question');
references.hidden = false;
fitQuestionMaterial();
assert.equal(section.classes['question-with-material'], true, 'a case study');
references.hidden = true;
material = {};
blocksOfCode = [{ textContent: 'a\nb\nc\n' }, { textContent: 'd\n' }];
fitQuestionMaterial();
assert.equal(section.classes['question-with-material'], true, 'code');
assert.equal(section.props['--code-lines'], 4, 'the lines of every block');
material = null;
blocksOfCode = [];
fitQuestionMaterial();
assert.equal(section.classes['question-with-material'], false, 'the next question is short again');
assert.equal(section.props['--code-lines'], 1);

console.log('Projector material tests passed');
