(function attachSafeMarkdown(root) {
  function escapeHtml(value) {
    return String(value || '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  const parser = root.marked;
  const sanitizer = root.DOMPurify;

  if (parser) {
    const defaultRenderer = new parser.Renderer();
    parser.use({
      breaks: true,
      renderer: {
        table(token) {
          const table = defaultRenderer.table.call(this, token);
          return `<div class="markdown-table-scroll" role="region" tabindex="0" aria-label="Scrollable table">${table}</div>`;
        },
        image(token) {
          return defaultRenderer.image.call(this, token).replace(
            '<img ',
            '<img class="markdown-image" referrerpolicy="no-referrer" decoding="async" '
          );
        },
        code(token) {
          if (root.MarkdownMashMermaidPolicy?.isMermaidFence(token.lang)) {
            return `<div class="mermaid-diagram"><pre><code>${escapeHtml(token.text)}</code></pre></div>`;
          }
          if (!root.hljs) return defaultRenderer.code.call(this, token);
          const requestedLanguage = String(token.lang || '').trim();
          const language = root.hljs.getLanguage(requestedLanguage)
            ? requestedLanguage
            : 'plaintext';
          const highlighted = root.hljs.highlight(token.text, { language }).value;
          return `<pre><code class="hljs language-${language}">${highlighted}</code></pre>`;
        }
      }
    });
  }

  const sanitizeOptions = {
    USE_PROFILES: { html: true },
    ADD_ATTR: ['referrerpolicy'],
    FORBID_TAGS: [
      'base',
      'button',
      'embed',
      'form',
      'iframe',
      'input',
      'link',
      'meta',
      'object',
      'option',
      'select',
      'style',
      'textarea'
    ],
    FORBID_ATTR: [
      'action',
      'formaction',
      'id',
      'name',
      'srcdoc',
      'style'
    ]
  };

  function isWhitespace(ch) {
    return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r';
  }

  function isAsciiDigit(ch) {
    return ch >= '0' && ch <= '9';
  }

  function createMathNonce(text) {
    let nonce = '';
    do {
      if (root.crypto && typeof root.crypto.getRandomValues === 'function') {
        const bytes = new Uint8Array(8);
        root.crypto.getRandomValues(bytes);
        nonce = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
      } else {
        nonce = Math.random().toString(16).slice(2) + Date.now().toString(16);
        nonce = nonce.replace(/[^a-z0-9]/gi, '');
      }
    } while (text.includes(`MMMATH${nonce}`));
    return nonce;
  }

  // Extract valid $...$ and $$...$$ spans while leaving fenced code blocks,
  // inline code spans, escaped \$, and plain-text currency amounts untouched.
  function tokenizeMath(source, allowDisplay) {
    const text = String(source || '');
    if (!text.includes('$')) return { text, tokens: [] };

    const nonce = createMathNonce(text);
    const tokens = [];
    let out = '';
    let i = 0;
    const len = text.length;
    let atLineStart = true;

    while (i < len) {
      // 1. Fenced code blocks (block mode only, up to 3 leading spaces).
      if (allowDisplay && atLineStart) {
        let spaces = 0;
        while (spaces < 3 && i + spaces < len && text[i + spaces] === ' ') spaces++;
        const fenceStart = i + spaces;
        const fenceChar = text[fenceStart];
        if (fenceChar === '`' || fenceChar === '~') {
          let fenceLen = 0;
          while (fenceStart + fenceLen < len && text[fenceStart + fenceLen] === fenceChar) {
            fenceLen++;
          }
          if (fenceLen >= 3) {
            let lineEnd = text.indexOf('\n', fenceStart + fenceLen);
            if (lineEnd === -1) lineEnd = len;
            const info = text.slice(fenceStart + fenceLen, lineEnd);
            if (fenceChar === '~' || !info.includes('`')) {
              let pos = lineEnd < len ? lineEnd + 1 : len;
              while (pos < len) {
                let nextLineEnd = text.indexOf('\n', pos);
                if (nextLineEnd === -1) nextLineEnd = len;
                const line = text.slice(pos, nextLineEnd);
                const closeMatch = line.match(/^[ ]{0,3}(`{3,}|~{3,})[ \t]*\r?$/);
                pos = nextLineEnd < len ? nextLineEnd + 1 : len;
                if (closeMatch && closeMatch[1][0] === fenceChar && closeMatch[1].length >= fenceLen) {
                  break;
                }
              }
              out += text.slice(i, pos);
              i = pos;
              atLineStart = true;
              continue;
            }
          }
        }
      }

      const ch = text[i];

      // 2. Inline code spans (CommonMark backtick runs).
      if (ch === '`') {
        let tickLen = 0;
        while (i + tickLen < len && text[i + tickLen] === '`') tickLen++;
        let search = i + tickLen;
        let closeIdx = -1;
        while (search < len) {
          const nextTick = text.indexOf('`', search);
          if (nextTick === -1) break;
          let runLen = 0;
          while (nextTick + runLen < len && text[nextTick + runLen] === '`') runLen++;
          if (runLen === tickLen) {
            closeIdx = nextTick + runLen;
            break;
          }
          search = nextTick + runLen;
        }
        if (closeIdx !== -1) {
          out += text.slice(i, closeIdx);
          atLineStart = text[closeIdx - 1] === '\n';
          i = closeIdx;
          continue;
        }
        out += text.slice(i, i + tickLen);
        i += tickLen;
        atLineStart = false;
        continue;
      }

      // 3. Backslash escapes: keep \\ and \$ intact so \$ never opens math.
      if (ch === '\\' && i + 1 < len) {
        const next = text[i + 1];
        if (next === '$' || next === '\\' || next === '`') {
          out += ch + next;
          i += 2;
          atLineStart = false;
          continue;
        }
      }

      // 4. Display math: $$...$$
      if (ch === '$' && text[i + 1] === '$') {
        let j = i + 2;
        let foundClose = -1;
        while (j < len) {
          if (text[j] === '\\' && j + 1 < len) {
            j += 2;
            continue;
          }
          if (text[j] === '$' && text[j + 1] === '$') {
            foundClose = j;
            break;
          }
          j++;
        }
        if (foundClose !== -1) {
          const raw = text.slice(i + 2, foundClose);
          const trimmed = raw.trim();
          if (trimmed.length > 0) {
            const placeholder = `MMMATH${nonce}IDX${tokens.length}END`;
            tokens.push({ placeholder, tex: trimmed, displayMode: Boolean(allowDisplay) });
            out += placeholder;
            i = foundClose + 2;
            atLineStart = false;
            continue;
          }
        }
        out += '$$';
        i += 2;
        atLineStart = false;
        continue;
      }

      // 5. Inline math: $...$ with strict Pandoc/GitHub currency rules.
      if (ch === '$') {
        const afterOpen = i + 1 < len ? text[i + 1] : '';
        if (afterOpen && !isWhitespace(afterOpen)) {
          let j = i + 1;
          let foundClose = -1;
          while (j < len) {
            const cj = text[j];
            if (cj === '\\' && j + 1 < len) {
              j += 2;
              continue;
            }
            // Do not span across a blank line (paragraph break).
            if (cj === '\n') {
              let k = j + 1;
              while (k < len && (text[k] === ' ' || text[k] === '\t' || text[k] === '\r')) k++;
              if (k < len && text[k] === '\n') break;
            }
            if (cj === '$') {
              const beforeClose = text[j - 1];
              const afterClose = j + 1 < len ? text[j + 1] : '';
              if (!isWhitespace(beforeClose) && !(afterClose && isAsciiDigit(afterClose))) {
                foundClose = j;
              }
              // Abort on the first unescaped $ so "$50 and $60 and $x$" stays safe.
              break;
            }
            j++;
          }
          if (foundClose !== -1) {
            const tex = text.slice(i + 1, foundClose);
            if (tex.length > 0) {
              const placeholder = `MMMATH${nonce}IDX${tokens.length}END`;
              tokens.push({ placeholder, tex, displayMode: false });
              out += placeholder;
              i = foundClose + 1;
              atLineStart = false;
              continue;
            }
          }
        }
        out += '$';
        i++;
        atLineStart = false;
        continue;
      }

      out += ch;
      atLineStart = ch === '\n';
      i++;
    }

    return { text: out, tokens };
  }

  function formatMathError(tex, reason) {
    const cleanReason = String(reason || 'Invalid formula')
      .replace(/^ParseError:\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim();
    const title = cleanReason ? `Invalid formula: ${cleanReason}` : 'Invalid formula';
    return `<span class="math-error" role="note" title="${escapeHtml(title)}"><span class="math-error-badge">Math</span><code>${escapeHtml(tex)}</code></span>`;
  }

  function renderMathToken(token) {
    const katexLib = root.katex;
    if (!katexLib || typeof katexLib.renderToString !== 'function') {
      return escapeHtml(token.displayMode ? `$$${token.tex}$$` : `$${token.tex}$`);
    }
    try {
      const rendered = katexLib.renderToString(token.tex, {
        displayMode: token.displayMode,
        trust: false,
        maxSize: 10,
        maxExpand: 100,
        throwOnError: false,
        strict: 'warn'
      });
      if (/^<span class="katex-error"(?=[\s>])/.test(rendered)) {
        const titleMatch = rendered.match(/\btitle="([^"]*)"/);
        const reason = titleMatch
          ? titleMatch[1]
            .replaceAll('&quot;', '"')
            .replaceAll('&#x27;', "'")
            .replaceAll('&#039;', "'")
            .replaceAll('&lt;', '<')
            .replaceAll('&gt;', '>')
            .replaceAll('&amp;', '&')
          : 'Invalid formula';
        return formatMathError(token.tex, reason);
      }
      return rendered;
    } catch (error) {
      return formatMathError(token.tex, error?.message || 'Invalid formula');
    }
  }

  function substituteMath(html, tokens) {
    if (!tokens.length) return html;
    let result = html;
    for (const token of tokens) {
      const rendered = renderMathToken(token);
      if (token.displayMode) {
        const standaloneParagraph = `<p>${token.placeholder}</p>`;
        if (result.includes(standaloneParagraph)) {
          result = result.replace(
            standaloneParagraph,
            () => `<div class="math-display" role="region" tabindex="0" aria-label="Formula">${rendered}</div>`
          );
          continue;
        }
        result = result.replace(
          token.placeholder,
          () => `<span class="math-display" role="region" tabindex="0" aria-label="Formula">${rendered}</span>`
        );
      } else {
        result = result.replace(
          token.placeholder,
          () => `<span class="math-inline">${rendered}</span>`
        );
      }
    }
    return result;
  }

  function sanitize(rendered) {
    if (!sanitizer) return escapeHtml(rendered);
    return sanitizer.sanitize(rendered, sanitizeOptions);
  }

  function block(value) {
    if (!parser) return escapeHtml(value);
    const input = String(value || '');
    if (!root.katex) return sanitize(parser.parse(input));
    const { text, tokens } = tokenizeMath(input, true);
    return substituteMath(sanitize(parser.parse(text)), tokens);
  }

  function inline(value) {
    if (!parser) return escapeHtml(value);
    const input = String(value || '');
    if (!root.katex) return sanitize(parser.parseInline(input));
    const { text, tokens } = tokenizeMath(input, false);
    return substituteMath(sanitize(parser.parseInline(text)), tokens);
  }

  root.MarkdownMashMarkdown = {
    block,
    inline,
    tokenizeMath
  };
}(globalThis));
