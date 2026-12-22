// On a phone the host's top bar shows icons only. Their words stay in the page
// for screen readers, and the tooltip says the same as the word.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, 'public', file), 'utf8');
const css = read('css/style.css').replace(/\/\*[\s\S]*?\*\//g, '');
const adminJs = read('js/admin.js');
const adminHtml = read('admin.html');

// Every action in the bar has a word, and an icon that says nothing itself.
const actions = [...adminHtml.matchAll(/<(a|button)\b[^>]*class="topbar-action[^>]*>([\s\S]*?)<\/\1>/g)];
assert.equal(actions.length, 4);
for (const [whole, , inside] of actions) {
  assert.match(inside, /<svg aria-hidden="true">/, whole);
  assert.match(inside, /<span>[A-Z][a-z]+<\/span>/, whole);
}

// No rule takes the words away from a screen reader; on a phone they are only out of sight.
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selectors]) => /\.topbar-action span\s*(,|$)/.test(selectors.trim()));
assert.equal(rules.length, 1);
const [[, , hidden]] = rules;
assert.doesNotMatch(hidden, /display:\s*none|visibility:\s*hidden/);
assert.match(hidden, /position:\s*absolute/);
assert.match(hidden, /width:\s*1px/);
assert.match(hidden, /clip:\s*rect\(0 0 0 0\)/);
// The hidden words stay inside their button, so they cannot make the page scroll.
assert.match(css, /\.topbar-action\s*\{[^}]*position:\s*relative/);

// admin.js functions, run on plain objects in place of the page.
const run = (name, globals) => {
  const source = adminJs.match(new RegExp(`function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n\\}`));
  assert.ok(source, `${name} is in admin.js`);
  return vm.runInNewContext(`(${source[0]})`, globals);
};

// In a guest trial the button leaves the trial: its word and its tooltip both say so.
const label = { textContent: 'Logout' };
const logoutBtn = { title: 'Logout', querySelector: () => label };
const labelLogout = run('labelLogout', { logoutBtn });
labelLogout(true);
assert.deepEqual([label.textContent, logoutBtn.title], ['Leave trial', 'Leave trial']);
labelLogout(false);
assert.deepEqual([label.textContent, logoutBtn.title], ['Logout', 'Logout']);

// "1 question", "2 questions" beside the room's title.
const questionCount = {};
const questionCountNoun = {};
const showQuestionCount = run('showQuestionCount', { questionCount, questionCountNoun });
for (const [count, noun] of [[0, 'questions'], [1, 'question'], [2, 'questions']]) {
  showQuestionCount(count);
  assert.deepEqual([questionCount.textContent, questionCountNoun.textContent], [count, noun]);
}
assert.match(adminHtml, /<span id="question-count">0<\/span> <span id="question-count-noun">questions<\/span>/);

console.log('Host top bar tests passed');
