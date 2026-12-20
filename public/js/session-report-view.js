// Export dialog, preview and print layout for the session PDF report. The
// numbers come from the pure MarkdownMashSessionReport model; this file only
// builds DOM. Everything a host or participant wrote goes through textContent.
// Wrapped so no top-level names join the shared admin script scope.
(function attachSessionReportView() {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const DIFFICULTY_LABELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
  const COLORS = {
    easy: '#16a34a',
    medium: '#d97706',
    hard: '#dc2626',
    none: '#cbd5e1',
    grid: '#e2e8f0',
    axis: '#64748b',
    ink: '#0f172a',
    brand: '#7c5cff'
  };

  let analytics = null;
  let returnFocusTo = null;
  // Bumped on every render so a slow earlier render cannot re-enable printing.
  let renderToken = 0;
  // Remember the host's choices per session while the tab stays open.
  const savedChoices = new Map();

  const modal = () => document.getElementById('report-export-modal');
  const preview = () => document.getElementById('report-preview');

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function svg(tag, attrs = {}, text) {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, String(value)));
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function formatDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'long', day: 'numeric' }).format(date);
  }

  function formatTime(value) {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date);
  }

  function formatDateTime(value) {
    return `${formatDate(value)}, ${formatTime(value)}`;
  }

  function formatDuration(ms) {
    if (ms === null || ms === undefined) return '—';
    const minutes = Math.max(1, Math.round(ms / 60000));
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest ? `${hours} h ${rest} min` : `${hours} h`;
  }

  function formatSeconds(ms) {
    return ms === null || ms === undefined ? '—' : `${(ms / 1000).toFixed(1)}s`;
  }

  function formatPercent(value) {
    return value === null || value === undefined ? '—' : `${value}%`;
  }

  // ---------- Charts ----------

  function scoreChart(report) {
    const width = 320;
    const height = 168;
    const left = 26;
    const right = 8;
    // Room above a full bar for both its count and the pass mark label.
    const top = 26;
    const bottom = 30;
    const plotW = width - left - right;
    const plotH = height - top - bottom;
    // An even axis maximum keeps the middle gridline on a whole number.
    const highest = Math.max(1, ...report.scoreBuckets.map(b => b.count));
    const max = highest === 1 ? 2 : highest + (highest % 2);
    const pass = report.meta.passingPercent;
    const chart = svg('svg', { viewBox: `0 0 ${width} ${height}`, class: 'report-chart', role: 'img' });
    chart.appendChild(svg('title', {}, 'Number of participants in each score range'));

    [0, 0.5, 1].forEach(fraction => {
      const y = top + plotH - plotH * fraction;
      chart.appendChild(svg('line', { x1: left, x2: width - right, y1: y, y2: y, stroke: COLORS.grid, 'stroke-width': 1 }));
      chart.appendChild(svg('text', { x: left - 6, y: y + 3, 'text-anchor': 'end', class: 'report-chart-tick' }, Math.round(max * fraction)));
    });

    const slot = plotW / report.scoreBuckets.length;
    // Buckets are equal-width over 0–100%, so the pass mark maps linearly.
    const passX = left + (plotW * Math.min(100, Math.max(0, pass))) / 100;
    report.scoreBuckets.forEach((bucket, i) => {
      const barH = (bucket.count / max) * plotH;
      const x = left + slot * i + slot * 0.14;
      const barW = slot * 0.72;
      let color = COLORS.medium;
      if (bucket.from >= pass) color = COLORS.easy;
      else if (bucket.to <= pass) color = COLORS.hard;
      chart.appendChild(svg('rect', { x, y: top + plotH - barH, width: barW, height: Math.max(barH, 0.5), rx: 3, fill: color }));
      if (bucket.count > 0) {
        // Beside the pass mark line, never under it.
        const center = x + barW / 2;
        const crossed = Math.abs(center - passX) < 10;
        chart.appendChild(svg('text', {
          x: crossed ? passX - 4 : center, y: top + plotH - barH - 4, 'text-anchor': crossed ? 'end' : 'middle', class: 'report-chart-value'
        }, bucket.count));
      }
      chart.appendChild(svg('text', { x: x + barW / 2, y: height - bottom + 14, 'text-anchor': 'middle', class: 'report-chart-tick' }, bucket.label));
    });

    chart.appendChild(svg('line', {
      x1: passX, x2: passX, y1: 11, y2: top + plotH,
      stroke: COLORS.ink, 'stroke-width': 1.2, 'stroke-dasharray': '4 3'
    }));
    chart.appendChild(svg('text', {
      x: passX, y: 8, 'text-anchor': passX > width - 50 ? 'end' : 'middle', class: 'report-chart-label'
    }, `Pass mark ${pass}%`));
    return chart;
  }

  function questionChart(report) {
    const width = 320;
    const height = 168;
    const left = 30;
    const right = 8;
    const top = 16;
    const bottom = 30;
    const plotW = width - left - right;
    const plotH = height - top - bottom;
    const questions = report.questions;
    const chart = svg('svg', { viewBox: `0 0 ${width} ${height}`, class: 'report-chart', role: 'img' });
    chart.appendChild(svg('title', {}, 'Percentage of correct answers for each question'));

    [0, 40, 70, 100].forEach(value => {
      const y = top + plotH - (plotH * value) / 100;
      const threshold = value === 40 || value === 70;
      chart.appendChild(svg('line', {
        x1: left, x2: width - right, y1: y, y2: y,
        stroke: threshold ? '#94a3b8' : COLORS.grid,
        'stroke-width': 1,
        ...(threshold ? { 'stroke-dasharray': '3 3' } : {})
      }));
      chart.appendChild(svg('text', { x: left - 6, y: y + 3, 'text-anchor': 'end', class: 'report-chart-tick' }, `${value}%`));
    });

    if (questions.length === 0) return chart;

    const slot = plotW / questions.length;
    const barW = Math.min(26, slot * 0.7);
    const labelEvery = Math.ceil(questions.length / 14);
    questions.forEach((q, i) => {
      const x = left + slot * i + (slot - barW) / 2;
      const answered = q.answered > 0;
      const barH = answered ? Math.max((plotH * q.correctPercent) / 100, 0.8) : 0.8;
      chart.appendChild(svg('rect', {
        x, y: top + plotH - barH, width: barW, height: barH, rx: Math.min(3, barW / 3),
        fill: answered ? COLORS[q.difficulty] : COLORS.none
      }));
      if (questions.length <= 14 && answered) {
        chart.appendChild(svg('text', {
          x: x + barW / 2, y: top + plotH - barH - 4, 'text-anchor': 'middle', class: 'report-chart-value'
        }, `${q.correctPercent}`));
      }
      if (i % labelEvery === 0) {
        chart.appendChild(svg('text', { x: x + barW / 2, y: height - bottom + 14, 'text-anchor': 'middle', class: 'report-chart-tick' }, q.label));
      }
    });
    return chart;
  }

  function legend(items) {
    const list = el('ul', 'report-legend');
    items.forEach(([color, label]) => {
      const item = el('li');
      const swatch = el('span', 'report-swatch');
      swatch.style.background = color;
      item.append(swatch, document.createTextNode(label));
      list.appendChild(item);
    });
    return list;
  }

  // ---------- Page pieces ----------

  function footer(report, page, total) {
    const node = el('footer', 'report-footer');
    const left = el('span');
    left.textContent = report.meta.generatedAt
      ? `Generated ${formatDateTime(report.meta.generatedAt)} · Markdown Mash`
      : 'Markdown Mash';
    node.append(left, el('span', null, `Page ${page} of ${total}`));
    return node;
  }

  function runningHead(report) {
    const node = el('header', 'report-running-head');
    node.append(el('strong', null, report.meta.title), el('span', null, formatDate(report.meta.startedAt)));
    return node;
  }

  function header(report) {
    const node = el('header', 'report-header');
    node.appendChild(el('p', 'report-kicker', 'Session report'));
    node.appendChild(el('h1', 'report-title', report.meta.title));
    if (report.meta.subtitle) node.appendChild(el('p', 'report-subtitle', report.meta.subtitle));

    const start = formatTime(report.meta.startedAt);
    const end = formatTime(report.meta.endedAt);
    const meta = [
      ['Date', formatDate(report.meta.startedAt)],
      ['Time', start && end ? `${start} – ${end}` : (start || '—')],
      ['Length', formatDuration(report.meta.durationMs)],
      ['Room', report.meta.code || '—']
    ];
    if (report.meta.courseName) meta.push(['Group', report.meta.courseName]);
    if (report.meta.preparedBy) meta.push(['Prepared by', report.meta.preparedBy]);

    const list = el('dl', 'report-meta');
    meta.forEach(([label, value]) => {
      const item = el('div');
      item.append(el('dt', null, label), el('dd', null, value));
      list.appendChild(item);
    });
    node.appendChild(list);
    return node;
  }

  function kpiStrip(report) {
    const { kpis, meta } = report;
    const tiles = [
      ['Participants', kpis.participants, kpis.participants === 1 ? 'person took part' : 'people took part'],
      ['Average score', formatPercent(kpis.avgScorePercent), `Median ${formatPercent(kpis.medianScorePercent)}`],
      ['Pass rate', formatPercent(kpis.passRatePercent), `${kpis.passedCount} of ${kpis.participants} at ${meta.passingPercent}%+`],
      ['Completion', formatPercent(kpis.completionRatePercent),
        kpis.ungradedQuestions > 0 ? 'answered every graded question' : 'answered every question'],
      ['Answer time', formatSeconds(kpis.avgResponseMs), 'average per question'],
      ['Questions', kpis.gradedQuestions, kpis.ungradedQuestions > 0 ? `+${kpis.ungradedQuestions} ungraded` : 'graded']
    ];
    const strip = el('section', 'report-kpis');
    tiles.forEach(([label, value, note], index) => {
      const tile = el('div', index === 1 ? 'report-kpi report-kpi-accent' : 'report-kpi');
      tile.append(el('span', 'report-kpi-label', label), el('span', 'report-kpi-value', value), el('span', 'report-kpi-note', note));
      strip.appendChild(tile);
    });
    return strip;
  }

  function chartCard(title, caption, chart, legendNode) {
    const card = el('figure', 'report-card report-chart-card');
    card.appendChild(el('h2', 'report-h2', title));
    card.appendChild(el('p', 'report-caption', caption));
    card.appendChild(chart);
    if (legendNode) card.appendChild(legendNode);
    return card;
  }

  function takeawaysBlock(report) {
    const card = el('section', 'report-card report-takeaways');
    card.appendChild(el('h2', 'report-h2', 'Key takeaways'));
    if (report.takeaways.length === 0) {
      card.appendChild(el('p', 'report-empty', 'No answers were recorded for this session.'));
      return card;
    }
    const list = el('ul');
    report.takeaways.forEach(text => list.appendChild(el('li', null, text)));
    card.appendChild(list);
    return card;
  }

  function performersBlock(report) {
    const card = el('section', 'report-card report-performers');
    card.appendChild(el('h2', 'report-h2', 'Top performers'));
    if (report.topPerformers.length === 0) {
      card.appendChild(el('p', 'report-empty', 'No participant results were recorded.'));
      return card;
    }
    const list = el('ol', 'report-podium');
    report.topPerformers.forEach(person => {
      const item = el('li', `report-podium-item report-rank-${person.rank}`);
      item.appendChild(el('span', 'report-podium-rank', person.rank));
      const body = el('div', 'report-podium-body');
      body.append(
        el('strong', null, person.name),
        el('span', null, `${person.scorePercent}% · ${person.correct}/${report.kpis.gradedQuestions} correct · ${formatSeconds(person.avgResponseMs)} avg`)
      );
      item.appendChild(body);
      list.appendChild(item);
    });
    card.appendChild(list);
    return card;
  }

  function notesBlock(report) {
    const card = el('section', 'report-card report-notes');
    card.appendChild(el('h2', 'report-h2', 'Facilitator notes'));
    card.appendChild(el('p', 'report-notes-text', report.meta.notes));
    return card;
  }

  function sectionsBlock(report) {
    const card = el('section', 'report-card');
    card.appendChild(el('h2', 'report-h2', 'Results by section'));
    card.appendChild(el('p', 'report-caption', 'Share of correct answers across each section’s graded questions.'));
    const list = el('ul', 'report-section-bars');
    report.sections.forEach(section => {
      const row = el('li');
      const name = el('span', 'report-section-name', section.title);
      const track = el('span', 'report-bar-track');
      const fill = el('span', 'report-bar-fill');
      const value = section.correctPercent ?? 0;
      fill.style.width = `${value}%`;
      fill.style.background = section.correctPercent === null
        ? COLORS.none
        : COLORS[value >= 70 ? 'easy' : value >= 40 ? 'medium' : 'hard'];
      track.appendChild(fill);
      const count = section.questionCount === 1 ? '1 question' : `${section.questionCount} questions`;
      row.append(name, track, el('span', 'report-section-value', formatPercent(section.correctPercent)), el('span', 'report-section-count', count));
      list.appendChild(row);
    });
    card.appendChild(list);
    return card;
  }

  function topicsBlock(report) {
    const card = el('section', 'report-card');
    card.appendChild(el('h2', 'report-h2', 'Results by topic'));
    const { rows, untagged, hiddenCount, minAnswers } = report.topics;
    const baseCaption = `Graded questions only. Topics need at least ${minAnswers || 5} answers to show accuracy.`;
    card.appendChild(el('p', 'report-caption', hiddenCount > 0
      ? `${baseCaption} ${hiddenCount} more ${hiddenCount === 1 ? 'topic is' : 'topics are'} in the CSV export.`
      : baseCaption));
    const list = el('ul', 'report-section-bars report-topic-bars');
    const allRows = [...rows, ...(untagged ? [untagged] : [])];
    allRows.forEach(topic => {
      const row = el('li', topic.isUntagged ? 'report-topic-untagged' : null);
      const name = el('span', 'report-section-name', topic.label);
      const track = el('span', 'report-bar-track');
      const fill = el('span', 'report-bar-fill');
      if (topic.tooFewAnswers) {
        fill.style.width = '0%';
        fill.style.background = COLORS.none;
      } else {
        fill.style.width = `${topic.correctPercent}%`;
        fill.style.background = COLORS[topic.difficulty || 'none'];
      }
      track.appendChild(fill);
      const valueText = topic.tooFewAnswers ? 'Too few' : `${topic.correctPercent}%`;
      const valueNode = el('span', topic.tooFewAnswers ? 'report-section-value report-topic-few' : 'report-section-value', valueText);
      const qLabel = topic.questionCount === 1 ? '1 Q' : `${topic.questionCount} Qs`;
      const aLabel = topic.answered === 1 ? '1 ans' : `${topic.answered} ans`;
      row.append(name, track, valueNode, el('span', 'report-section-count', `${qLabel} · ${aLabel}`));
      list.appendChild(row);
    });
    card.appendChild(list);
    return card;
  }

  function tagListNode(tags) {
    const wrap = el('span', 'report-tag-list');
    tags.forEach(tag => wrap.appendChild(el('span', 'report-tag-chip', tag)));
    return wrap;
  }

  function table(headings, rows, className) {
    const node = el('table', `report-table ${className || ''}`.trim());
    const head = el('thead');
    const headRow = el('tr');
    headings.forEach(text => headRow.appendChild(el('th', null, text)));
    head.appendChild(headRow);
    const body = el('tbody');
    rows.forEach(cells => {
      const tr = el('tr');
      cells.forEach(cell => {
        const td = el('td');
        if (cell instanceof Node) td.appendChild(cell);
        else td.textContent = cell;
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    node.append(head, body);
    return node;
  }

  function badge(difficulty) {
    if (!difficulty) return el('span', 'report-badge report-badge-none', 'No answers');
    return el('span', `report-badge report-badge-${difficulty}`, DIFFICULTY_LABELS[difficulty]);
  }

  function questionsBlock(report) {
    const card = el('section', 'report-card');
    card.appendChild(el('h2', 'report-h2', 'Question results'));
    const { rows, mode, hiddenCount } = report.questionTable;
    card.appendChild(el('p', 'report-caption', mode === 'hardest'
      ? `The ${rows.length} hardest of ${report.questions.length} graded questions. ${hiddenCount} more are in the CSV export.`
      : 'Every graded question, in the order it was asked. Easy is 70%+ correct, hard is under 40%.'));
    const showSection = report.sections.length > 0;
    const headings = ['#', 'Question', ...(showSection ? ['Section'] : []), 'Correct', 'Answers', 'Avg time', 'Difficulty', 'Top wrong answer'];
    card.appendChild(table(headings, rows.map(q => {
      const wrong = q.topWrong ? `${q.topWrong.option} (${q.topWrong.percent}%)` : '—';
      let promptCell = el('span', 'report-clip', q.text);
      if (Array.isArray(q.tags) && q.tags.length > 0) {
        const box = el('div', 'report-question-cell');
        box.append(promptCell, tagListNode(q.tags));
        promptCell = box;
      }
      return [
        q.label,
        promptCell,
        ...(showSection ? [el('span', 'report-clip', q.sectionTitle || '—')] : []),
        q.answered > 0 ? `${q.correctPercent}%` : '—',
        `${q.answered}`,
        formatSeconds(q.avgResponseMs),
        badge(q.difficulty),
        el('span', 'report-clip', wrong)
      ];
    }), showSection ? 'report-table-questions report-table-with-section' : 'report-table-questions'));
    return card;
  }

  function rankingBlock(report) {
    const card = el('section', 'report-card');
    card.appendChild(el('h2', 'report-h2', 'Participant ranking'));
    const { rows, hiddenCount } = report.ranking;
    if (rows.length === 0) {
      card.appendChild(el('p', 'report-empty', 'No participant results were recorded.'));
      return card;
    }
    card.appendChild(el('p', 'report-caption', hiddenCount > 0
      ? `Top ${rows.length} of ${rows.length + hiddenCount}. Ties are broken by average answer time. The full list is in the CSV export.`
      : 'Ties are broken by average answer time.'));
    card.appendChild(table(
      ['Rank', 'Participant', 'Correct', 'Score', 'Result', 'Avg time', 'Streak'],
      rows.map(p => [
        `${p.rank}`,
        el('span', 'report-clip', p.name),
        `${p.correct} / ${report.kpis.gradedQuestions}`,
        `${p.points} / ${report.meta.totalScore} (${p.scorePercent}%)`,
        el('span', `report-badge ${p.passed ? 'report-badge-easy' : 'report-badge-hard'}`, p.passed ? 'Passed' : 'Below pass mark'),
        formatSeconds(p.avgResponseMs),
        `${p.bestStreak}`
      ]),
      'report-table-ranking'
    ));
    return card;
  }

  // ---------- Question appendix ----------

  function questionBody(text) {
    const body = el('div', 'report-qa-body');
    // The host wrote this Markdown; it only reaches innerHTML through the
    // shared sanitising helper. Without it, show the source as plain text.
    if (window.MarkdownMashMarkdown) body.innerHTML = window.MarkdownMashMarkdown.block(text);
    else {
      body.classList.add('report-qa-plain');
      body.textContent = text;
    }
    return body;
  }

  function questionExplanation(text) {
    const box = el('div', 'report-qa-explanation');
    box.appendChild(el('p', 'report-qa-explanation-label', 'Explanation'));
    const body = el('div', 'report-qa-explanation-body');
    if (window.MarkdownMashMarkdown) body.innerHTML = window.MarkdownMashMarkdown.block(text);
    else {
      body.classList.add('report-qa-plain');
      body.textContent = text;
    }
    box.appendChild(body);
    return box;
  }

  function questionItems(report) {
    const items = [];
    let section = null;
    report.questionList.forEach(question => {
      if (question.sectionTitle && question.sectionTitle !== section) {
        items.push(el('li', 'report-qa-section', question.sectionTitle));
      }
      section = question.sectionTitle;
      const item = el('li', 'report-qa-item');
      item.appendChild(el('span', question.graded ? 'report-qa-label' : 'report-qa-label report-qa-label-ungraded',
        question.label || 'Ungraded'));
      if (Array.isArray(question.tags) && question.tags.length > 0) {
        item.appendChild(tagListNode(question.tags));
      }
      item.appendChild(questionBody(question.text));
      if (question.explanation) item.appendChild(questionExplanation(question.explanation));
      items.push(item);
    });
    return items;
  }

  // Pagination measures real heights, so images must have their size first.
  // A broken or slow image must not hold up the preview.
  function imagesSettled(nodes, timeoutMs) {
    const pending = nodes.flatMap(node => [...node.querySelectorAll('img')]).filter(img => !img.complete);
    if (pending.length === 0) return Promise.resolve();
    const loads = pending.map(img => new Promise(resolve => {
      img.addEventListener('load', resolve, { once: true });
      img.addEventListener('error', resolve, { once: true });
    }));
    return Promise.race([Promise.all(loads), new Promise(resolve => setTimeout(resolve, timeoutMs))]);
  }

  function questionPage(report, first) {
    const page = el('article', 'report-page report-page-questions');
    page.appendChild(runningHead(report));
    if (first) {
      const intro = el('div', 'report-qa-intro');
      intro.append(
        el('h2', 'report-h2', 'Questions'),
        el('p', 'report-caption', 'Every question as it was asked, in order. Answer options are not shown.')
      );
      page.appendChild(intro);
    }
    const list = el('ol', 'report-qa-list');
    page.appendChild(list);
    return { page, list };
  }

  function overflows(list) {
    return list.scrollHeight > list.clientHeight + 1;
  }

  // Fills fixed-height pages one item at a time. The pages are already in the
  // visible preview, so each check uses the same layout the print will use.
  function paginateQuestions(report, container, token) {
    const items = questionItems(report);
    const created = [];
    let current = null;
    const startPage = () => {
      current = questionPage(report, created.length === 0);
      created.push(current.page);
      container.appendChild(current.page);
    };
    startPage();
    return imagesSettled(items, 4000).then(() => {
      // The preview was closed or re-rendered while images were loading.
      if (token !== renderToken) return created;
      items.forEach(item => {
        current.list.appendChild(item);
        if (!overflows(current.list) || current.list.children.length === 1) {
          if (current.list.children.length === 1 && overflows(current.list)) markShortened(item);
          return;
        }
        item.remove();
        // Carry a section heading over rather than leave it alone at the foot.
        const carried = current.list.lastElementChild?.classList.contains('report-qa-section')
          ? current.list.lastElementChild
          : null;
        if (carried) carried.remove();
        startPage();
        if (carried) current.list.appendChild(carried);
        current.list.appendChild(item);
        if (overflows(current.list)) markShortened(item);
      });
      return created;
    });
  }

  // A single question taller than a page is cut at the page edge; say so
  // rather than lose the end silently.
  function markShortened(item) {
    item.classList.add('report-qa-shortened');
    // Placed above the text, because the bottom of the item is what gets cut.
    const body = item.querySelector('.report-qa-body');
    item.insertBefore(
      el('p', 'report-qa-note', 'This question is longer than a page, so its end is cut off.'),
      body || item.lastChild
    );
  }

  // Questions take up to three lines when the page has room for them, and one
  // line on a full page (many questions, sections and participants).
  function fitQuestionRows(page) {
    const rows = page.querySelector('.report-table-questions');
    const last = page.lastElementChild;
    const room = page.clientHeight - parseFloat(getComputedStyle(page).paddingBottom);
    rows.classList.add('report-table-wrapped');
    for (const lines of [3, 2]) {
      rows.style.setProperty('--question-lines', lines);
      if (last.offsetTop + last.offsetHeight <= room) return;
    }
    rows.classList.remove('report-table-wrapped');
  }

  function renderReport(report, token) {
    const pages = document.getElementById('report-pages');
    pages.replaceChildren();

    const page1 = el('article', 'report-page');
    page1.appendChild(header(report));
    page1.appendChild(kpiStrip(report));
    const charts = el('div', 'report-grid-2');
    charts.append(
      chartCard('Score distribution', 'How many participants landed in each score range.', scoreChart(report),
        legend([[COLORS.easy, 'At or above pass mark'], [COLORS.medium, 'Range contains pass mark'], [COLORS.hard, 'Below pass mark']])),
      chartCard('Correct answers by question', 'Share of the room that answered each graded question correctly.', questionChart(report),
        legend([[COLORS.easy, 'Easy 70%+'], [COLORS.medium, 'Medium 40–69%'], [COLORS.hard, 'Hard <40%']]))
    );
    page1.appendChild(charts);
    page1.appendChild(takeawaysBlock(report));
    const bottom = el('div', report.meta.notes ? 'report-grid-2' : 'report-grid-1');
    bottom.appendChild(performersBlock(report));
    if (report.meta.notes) bottom.appendChild(notesBlock(report));
    page1.appendChild(bottom);

    const page2 = el('article', 'report-page');
    page2.appendChild(runningHead(report));
    if (report.sections.length > 0) page2.appendChild(sectionsBlock(report));
    if (report.topics && report.topics.hasTags) page2.appendChild(topicsBlock(report));
    page2.appendChild(questionsBlock(report));
    page2.appendChild(rankingBlock(report));

    pages.append(page1, page2);
    fitQuestionRows(page2);
    const extra = report.questionList && report.questionList.length > 0
      ? paginateQuestions(report, pages, token)
      : Promise.resolve([]);
    // Footers go on last, once the total page count is known.
    return extra.then(questionPages => {
      if (token !== renderToken) return;
      const all = [page1, page2, ...questionPages];
      all.forEach((page, i) => page.appendChild(footer(report, i + 1, all.length)));
    });
  }

  // ---------- Dialog, preview, print ----------

  function readChoices() {
    return {
      title: document.getElementById('report-title-input').value,
      subtitle: document.getElementById('report-subtitle-input').value,
      preparedBy: document.getElementById('report-prepared-input').value,
      nameMode: document.getElementById('report-names-select').value,
      notes: document.getElementById('report-notes-input').value,
      showGeneratedAt: document.getElementById('report-generated-input').checked,
      includeQuestions: document.getElementById('report-questions-input').checked
    };
  }

  function fillChoices(choices) {
    document.getElementById('report-title-input').value = choices.title || '';
    document.getElementById('report-subtitle-input').value = choices.subtitle || '';
    document.getElementById('report-prepared-input').value = choices.preparedBy || '';
    document.getElementById('report-names-select').value = choices.nameMode || 'full';
    document.getElementById('report-notes-input').value = choices.notes || '';
    document.getElementById('report-generated-input').checked = choices.showGeneratedAt !== false;
    document.getElementById('report-questions-input').checked = choices.includeQuestions === true;
  }

  function showDialog() {
    modal().classList.remove('hidden');
    document.getElementById('report-title-input').focus();
  }

  function hideDialog() {
    modal().classList.add('hidden');
  }

  function open(data, defaults = {}) {
    analytics = data;
    returnFocusTo = document.activeElement;
    const code = data && data.session ? data.session.code : '';
    fillChoices(savedChoices.get(code) || {
      title: data && data.session ? data.session.quizTitle : '',
      preparedBy: defaults.preparedBy || '',
      nameMode: 'full',
      showGeneratedAt: true
    });
    showDialog();
  }

  function showPreview() {
    const choices = readChoices();
    savedChoices.set(analytics.session.code, choices);
    const report = window.MarkdownMashSessionReport.buildSessionReport(analytics, choices);
    preview().dataset.fileTitle = `${report.meta.title} - ${formatDate(report.meta.startedAt)}`;
    hideDialog();
    // Show the preview before rendering: question pages are split by
    // measuring laid-out heights, which needs a visible container.
    preview().classList.remove('hidden');
    document.body.classList.add('report-open');
    preview().scrollTop = 0;
    const printBtn = document.getElementById('report-print-btn');
    printBtn.disabled = true;
    const token = ++renderToken;
    renderReport(report, token).finally(() => {
      if (token !== renderToken) return;
      printBtn.disabled = false;
      printBtn.focus();
    });
  }

  function closeAll() {
    renderToken += 1;
    hideDialog();
    preview().classList.add('hidden');
    document.body.classList.remove('report-open');
    document.getElementById('report-pages').replaceChildren();
    if (returnFocusTo && typeof returnFocusTo.focus === 'function') returnFocusTo.focus();
    returnFocusTo = null;
  }

  function print() {
    // Browsers use the document title as the suggested PDF file name.
    const previousTitle = document.title;
    document.title = preview().dataset.fileTitle || previousTitle;
    const restore = () => {
      document.title = previousTitle;
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);
    window.print();
  }

  function init() {
    if (!modal() || !preview()) return;
    document.getElementById('report-export-form').addEventListener('submit', event => {
      event.preventDefault();
      if (!analytics) return;
      showPreview();
    });
    document.getElementById('report-export-close').addEventListener('click', closeAll);
    document.getElementById('report-close-btn').addEventListener('click', closeAll);
    document.getElementById('report-edit-btn').addEventListener('click', () => {
      preview().classList.add('hidden');
      document.body.classList.remove('report-open');
      showDialog();
    });
    document.getElementById('report-print-btn').addEventListener('click', print);
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      if (!modal().classList.contains('hidden') || !preview().classList.contains('hidden')) closeAll();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.MarkdownMashReportView = { open, close: closeAll };
}());
