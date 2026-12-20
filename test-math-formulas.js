const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { Marked } = require('marked');
const katex = require('katex');

const sanitizeCalls = [];
function createMarkdownContext() {
  // Stub sanitizer that enforces FORBID_ATTR style stripping and records options.
  const DOMPurify = {
    sanitize(html, options) {
      sanitizeCalls.push(options);
      assert.equal(options.USE_PROFILES.html, true);
      assert.ok(options.FORBID_TAGS.includes('style'));
      assert.ok(options.FORBID_ATTR.includes('style'));
      return String(html).replace(/\s+style="[^"]*"/gi, '');
    }
  };
  const context = vm.createContext({
    marked: new Marked(),
    DOMPurify,
    katex,
    crypto: crypto.webcrypto
  });
  vm.runInContext(fs.readFileSync('public/js/markdown.js', 'utf8'), context);
  return context.MarkdownMashMarkdown;
}

const md = createMarkdownContext();

// 1. Currency safety (strict Pandoc / GitHub rules).
for (const sample of [
  'The ticket costs $50 and the meal costs $60.',
  'Range is $50–$60 per seat.',
  'Save $ 10 today or $ 20 tomorrow.',
  'Empty $$ on one line stays plain.',
  'Unclosed $a\n\nnext paragraph $b stays plain.'
]) {
  const html = md.block(sample);
  assert.doesNotMatch(html, /class="katex"/, `expected plain text for: ${sample}`);
  assert.doesNotMatch(html, /class="math-/, `expected no math wrapper for: ${sample}`);
}

// Currency mixed with a valid inline formula on the same line.
const mixedCurrency = md.block('The ticket costs $50 and $60, so $x = 110$.');
assert.match(mixedCurrency, /\$50 and \$60/);
assert.match(mixedCurrency, /class="math-inline"/);
assert.match(mixedCurrency, /class="katex"/);

// 2. Fenced code blocks and inline code spans remain opaque.
const fencedBash = md.block('```bash\necho $HOME and $PATH\n$$not math$$\n```');
assert.doesNotMatch(fencedBash, /class="katex"/);
assert.match(fencedBash, /\$HOME/);
assert.match(fencedBash, /\$\$not math\$\$/);

const fencedTilde = md.block('~~~python\nprice = "$50"\n~~~');
assert.doesNotMatch(fencedTilde, /class="katex"/);
assert.match(fencedTilde, /\$50/);

const inlineCode = md.block("Run `echo $PATH` or ``awk '{print $1}'`` in bash.");
assert.doesNotMatch(inlineCode, /class="katex"/);
assert.match(inlineCode, /<code>echo \$PATH<\/code>/);
assert.match(inlineCode, /<code>awk (?:'|&#39;)\{print \$1\}(?:'|&#39;)<\/code>/);

// 3. Escaped dollar signs.
const escaped = md.block('Price is \\$50 for $n$ seats.');
assert.match(escaped, /\$50/);
assert.match(escaped, /class="math-inline"/);
assert.match(escaped, /<annotation encoding="application\/x-tex">n<\/annotation>/);

const escapedInsideMath = md.block('Total is $\\$5 + \\$10$.');
assert.match(escapedInsideMath, /class="math-inline"/);
assert.match(escapedInsideMath, /class="katex"/);

// 4. Inline and display math.
const inlineMath = md.block('Derivative of $f(x) = x^3$ at $x = 2$.');
assert.equal((inlineMath.match(/class="math-inline"/g) || []).length, 2);
assert.equal((inlineMath.match(/class="katex"/g) || []).length, 2);

const displaySingle = md.block('$$\\sigma = \\sqrt{\\frac{1}{N}\\sum_{i=1}^{N}(x_i - \\mu)^2}$$');
assert.match(displaySingle, /^<div class="math-display" role="region" tabindex="0" aria-label="Formula">/);
assert.doesNotMatch(displaySingle, /<p><div class="math-display"/);
assert.match(displaySingle, /class="katex-display"/);

const displayMulti = md.block('Bayes:\n\n$$\nP(A \\mid B) = \\frac{P(B \\mid A)\\,P(A)}{P(B)}\n$$');
assert.match(displayMulti, /<div class="math-display" role="region" tabindex="0" aria-label="Formula">/);
assert.match(displayMulti, /class="katex-display"/);

// Options use inline(): display delimiters flatten cleanly to inline math.
const optionMath = md.inline('$$x^2 + 1$$');
assert.match(optionMath, /class="math-inline"/);
assert.doesNotMatch(optionMath, /class="katex-display"/);

// 5. Broken-formula soft error pill (never throws).
const brokenInline = md.block('Broken $\\frac{1}{2$ here.');
assert.match(brokenInline, /class="math-error"/);
assert.match(brokenInline, /<span class="math-error-badge">Math<\/span><code>\\frac\{1\}\{2<\/code>/);
assert.doesNotMatch(brokenInline, /katex-error/);
assert.doesNotMatch(brokenInline, /color:#cc0000/);

const brokenDisplay = md.block('$$\\sqrt{$$');
assert.match(brokenDisplay, /class="math-display"/);
assert.match(brokenDisplay, /class="math-error"/);

// 6. Hostile LaTeX and DOMPurify contract.
const userStyleWithMath = md.block('<span style="color:red">hi</span> $x^2$');
assert.doesNotMatch(userStyleWithMath, /color:red/);
assert.match(userStyleWithMath, /class="katex"/);

const hostileHref = md.block('$\\href{javascript:alert(1)}{click}$');
assert.doesNotMatch(hostileHref, /<a\b/i);
assert.doesNotMatch(hostileHref, /\bhref=/i);

const hostileUrl = md.block('$\\url{javascript:alert(1)}$');
assert.doesNotMatch(hostileUrl, /<a\b/i);

const hostileHtmlStyle = md.block('$\\htmlStyle{background:url(https://evil.example)}{x}$');
assert.doesNotMatch(hostileHtmlStyle, /style="[^"]*background:url/i);
assert.doesNotMatch(hostileHtmlStyle.split('class="katex-html"')[1] || '', /evil\.example/i);

const hostileHtmlClass = md.block('$\\htmlClass{evil}{x}$');
assert.doesNotMatch(hostileHtmlClass, /class="[^"]*\bevil\b/);

const macroBomb = md.block('$\\def\\a{\\a\\a}\\a$');
assert.match(macroBomb, /class="math-error"/);

const oversizeRule = md.block('$\\rule{999em}{999em}$');
const oversizeHtml = oversizeRule.split('class="katex-html"')[1] || '';
assert.doesNotMatch(oversizeHtml, /999em/);
assert.match(oversizeHtml, /10em/);

assert.ok(sanitizeCalls.length > 10, 'DOMPurify.sanitize should run on every markdown render');

console.log('Math formula tests passed');
