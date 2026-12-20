const assert = require('node:assert/strict');
const fs = require('node:fs');
const { parseQuizMarkdown } = require('./quiz-structure');
const { parseSurveyMarkdown, normalizeStoredSurvey } = require('./survey-structure');
const { getQuestionForParticipants } = require('./question-payload');
const {
  EXPLANATION_BONUS_SECONDS,
  MAX_PAUSE_SECONDS,
  DEFAULT_PAUSE_SECONDS,
  nextAutopilotStep
} = require('./autopilot');
const { buildSessionReport } = require('./public/js/session-report');
const {
  decideSwipeDirection,
  findScrollableAncestor,
  SWIPE_MIN_DISTANCE,
  SWIPE_DOMINANCE_RATIO,
  SWIPE_MAX_DURATION_MS
} = require('./public/js/case-study-panels');

// ============================================
// 1. Parser: :::explanation ... :::
// ============================================

const quizWithExplanation = parseQuizMarkdown([
  '# Stats Quiz',
  '# Score 100',
  '',
  '## Q1: What is the variance of a constant $X = c$?',
  '- [ ] $c$',
  '- [x] $0$',
  '::time=20',
  ':::explanation',
  'Because $X$ never deviates from $\\mu = c$, every term $(x_i - \\mu)^2 = 0$.',
  '',
  '```python',
  '# Code with literal fence closer inside:',
  ':::',
  '```',
  '',
  'So $\\operatorname{Var}(X) = 0$.',
  ':::',
  '',
  '## Q2: Plain question without explanation?',
  '- [x] Yes',
  '- [ ] No'
].join('\n'));

assert.equal(quizWithExplanation.questions.length, 2, 'two questions parsed');
assert.ok(
  quizWithExplanation.questions[0].explanation.includes('Because $X$ never deviates'),
  'explanation body captured'
);
assert.ok(
  quizWithExplanation.questions[0].explanation.includes('```python\n# Code with literal fence closer inside:\n:::\n```'),
  '::: inside a fenced code block does not prematurely close :::explanation'
);
assert.ok(
  quizWithExplanation.questions[0].explanation.endsWith('So $\\operatorname{Var}(X) = 0$.'),
  'explanation continues after fenced code block until outer :::'
);
assert.equal(quizWithExplanation.questions[1].explanation, null, 'question without explanation has null');

// Block isolation: directives and headings inside :::explanation do not mutate quiz/question
const isolated = parseQuizMarkdown([
  '# Real Title',
  '# Score 100',
  '',
  '## Q1: Isolation test?',
  '- [x] Correct',
  '- [ ] Wrong',
  '::time=25',
  ':::explanation',
  '# Fake Title',
  '- [ ] Not an option',
  '- Bullet point',
  '::time=5',
  '::type=ungraded',
  '::case=nonexistent',
  ':::'
].join('\n'));

assert.equal(isolated.title, 'Real Title', '# inside explanation does not clobber quiz title');
assert.deepEqual(isolated.questions[0].options, ['Correct', 'Wrong'], 'options inside explanation are not added');
assert.equal(isolated.questions[0].timeLimit, 25, '::time inside explanation does not overwrite timeLimit');
assert.equal(isolated.questions[0].type, 'graded', '::type inside explanation does not overwrite type');
assert.equal(isolated.questions[0].caseStudyId, undefined, '::case inside explanation does not attach a case');
assert.ok(isolated.questions[0].explanation.includes('# Fake Title'), 'isolated lines stay verbatim in explanation');
assert.ok(isolated.questions[0].explanation.includes('::time=5'), 'directives stay verbatim in explanation');

// Stray ::: outside :::explanation stays literal text
const stray = parseQuizMarkdown([
  '# Stray Test',
  ':::case c1 | Reference',
  ':::panel Panel A',
  'Literal delimiter:',
  ':::',
  ':::endcase',
  '',
  '## Q1: Stray line below?',
  '::case=c1',
  ':::',
  '- [x] Keep it',
  '- [ ] Drop it'
].join('\n'));

assert.ok(stray.caseStudies[0].panels[0].text.includes(':::'), 'stray ::: inside :::panel stays literal');
assert.ok(stray.questions[0].text.includes(':::'), 'stray ::: inside question stays literal');
assert.equal(stray.questions[0].explanation, null, 'stray ::: does not create an explanation');

// Validation errors
function assertInvalid(markdown, expectedMessage, survey = false) {
  const parser = survey ? parseSurveyMarkdown : parseQuizMarkdown;
  assert.throws(
    () => parser(markdown),
    err => err.code === 'MARKDOWN_STRUCTURE_INVALID' && err.message === expectedMessage,
    `expected "${expectedMessage}"`
  );
}

assertInvalid(
  ['# Quiz', ':::explanation', 'Top level', ':::', '## Q1: Hi?', '- [x] A'].join('\n'),
  'Place :::explanation inside a question.'
);

assertInvalid(
  [
    '# Quiz',
    ':::case c1 | Ref',
    ':::panel A',
    ':::explanation',
    'Inside case',
    ':::',
    ':::endcase',
    '## Q1: Hi?',
    '::case=c1',
    '- [x] A'
  ].join('\n'),
  'Place :::explanation inside a question.'
);

assertInvalid(
  ['# Quiz', '## Q1: Empty?', '- [x] A', ':::explanation', '   ', ':::'].join('\n'),
  ':::explanation cannot be empty.'
);

assertInvalid(
  [
    '# Quiz',
    '## Q1: Duplicate?',
    '- [x] A',
    ':::explanation',
    'First',
    ':::',
    ':::explanation',
    'Second',
    ':::'
  ].join('\n'),
  'A question can have only one :::explanation block.'
);

assertInvalid(
  ['# Quiz', '## Q1: Unclosed EOF?', '- [x] A', ':::explanation', 'Missing closer'].join('\n'),
  'Close :::explanation with ::: (outside any code fence).'
);

assertInvalid(
  [
    '# Quiz',
    '## Q1: Unclosed before next question?',
    '- [x] A',
    ':::explanation',
    'Missing closer',
    '## Q2: Next?',
    '- [x] B'
  ].join('\n'),
  'Close :::explanation with ::: (outside any code fence).'
);

assertInvalid(
  [
    '# Quiz',
    '## Q1: Unclosed before section?',
    '- [x] A',
    ':::explanation',
    'Missing closer',
    '# Section: Next',
    '## Q2: Next?',
    '- [x] B'
  ].join('\n'),
  'Close :::explanation with ::: (outside any code fence).'
);

assertInvalid(
  [
    '# Quiz',
    '## Q1: Unclosed before case?',
    '- [x] A',
    ':::explanation',
    'Missing closer',
    ':::case c1 | Ref',
    ':::panel A',
    'Body',
    ':::endcase'
  ].join('\n'),
  'Close :::explanation with ::: (outside any code fence).'
);

assertInvalid(
  ['# Quiz', '## Q1: Trailing junk?', '- [x] A', ':::explanation extra', 'Body', ':::'].join('\n'),
  'Use :::explanation on its own line.'
);

// Survey mode: validates syntax, discards explanation; normalizeStoredSurvey strips stray field
const surveyParsed = parseSurveyMarkdown([
  '# Pulse',
  '## Q1: How was the pace?',
  '- Fast',
  '- Just right',
  ':::explanation',
  'Valid syntax, discarded for surveys.',
  ':::'
].join('\n'));

assert.equal('explanation' in surveyParsed.questions[0], false, 'survey parser discards explanation');
assertInvalid(
  ['# Pulse', '## Q1: Bad survey explanation?', '- Yes', ':::explanation', '   ', ':::'].join('\n'),
  ':::explanation cannot be empty.',
  true
);
assertInvalid(
  ['# Pulse', '## Q1: Unclosed survey?', '- Yes', ':::explanation', 'No closer'].join('\n'),
  'Close :::explanation with ::: (outside any code fence).',
  true
);

const normalizedSurvey = normalizeStoredSurvey({
  title: 'Converted',
  questions: [
    { text: 'Q?', options: ['A', 'B'], explanation: 'Must be stripped' }
  ]
});
assert.equal('explanation' in normalizedSurvey.questions[0], false, 'normalizeStoredSurvey strips stray explanation');

// ============================================
// 2. No-early-leak payload contract
// ============================================

const participantPayload = getQuestionForParticipants(quizWithExplanation.questions[0], quizWithExplanation);
assert.equal('explanation' in participantPayload, false, 'question-payload allowlist never includes explanation');
assert.equal(participantPayload.explanation, undefined, 'explanation is undefined in participant payload');

// ============================================
// 3. Autopilot +5 s bonus, 30 s cap, pre-Q1 exclusion
// ============================================

assert.equal(EXPLANATION_BONUS_SECONDS, 5, 'explanation bonus is 5 seconds');

function makeSession({ pauseSeconds = DEFAULT_PAUSE_SECONDS, showingResults = true, currentStepIndex = 0 } = {}) {
  return {
    quizState: {
      autopilot: true,
      isRunning: true,
      autopilotPauseSeconds: pauseSeconds,
      showingResults,
      currentStepIndex
    },
    participants: {}
  };
}

assert.deepEqual(
  nextAutopilotStep(makeSession({ pauseSeconds: 8, showingResults: true }), 1, { hasExplanation: true }),
  { action: 'advance', delayMs: 13000 },
  'default 8 s pause gets +5 s bonus -> 13 s when explanation is present'
);
assert.deepEqual(
  nextAutopilotStep(makeSession({ pauseSeconds: 8, showingResults: true }), 1, { hasExplanation: false }),
  { action: 'advance', delayMs: 8000 },
  'default 8 s pause stays 8 s without explanation'
);
assert.deepEqual(
  nextAutopilotStep(makeSession({ pauseSeconds: 28, showingResults: true }), 1, { hasExplanation: true }),
  { action: 'advance', delayMs: MAX_PAUSE_SECONDS * 1000 },
  '28 s pause + 5 s bonus is capped at MAX_PAUSE_SECONDS (30 s)'
);
assert.deepEqual(
  nextAutopilotStep(makeSession({ pauseSeconds: 8, showingResults: false, currentStepIndex: -1 }), undefined, { hasExplanation: true }),
  { action: 'advance', delayMs: 8000 },
  'pre-Q1 pause never receives the explanation bonus'
);

// ============================================
// 4. Report appendix & markShortened() placement
// ============================================

const report = buildSessionReport({
  session: { code: 'ABC123', quizTitle: 'Stats', totalScore: 100, passingPercent: 70 },
  outline: [
    { index: 0, gradedNumber: 1, type: 'graded', text: 'Q1?', sectionTitle: null, explanation: 'Because $0$.' },
    { index: 1, gradedNumber: 2, type: 'graded', text: 'Q2?', sectionTitle: null, explanation: null }
  ],
  questions: [],
  participants: []
}, { includeQuestions: true });

assert.equal(report.questionList[0].explanation, 'Because $0$.', 'report questionList forwards explanation');
assert.equal(report.questionList[1].explanation, null, 'report questionList keeps null when absent');

const reportViewSource = fs.readFileSync('public/js/session-report-view.js', 'utf8');
assert.match(
  reportViewSource,
  /function markShortened\(item\)[\s\S]*?item\.querySelector\('\.report-qa-body'\)[\s\S]*?item\.insertBefore\(/,
  'markShortened inserts overflow note before .report-qa-body rather than item.lastChild'
);

// ============================================
// 5. Case study panel touch swipe & scrollable-child guard
// ============================================

assert.equal(SWIPE_MIN_DISTANCE, 48);
assert.equal(SWIPE_DOMINANCE_RATIO, 1.5);
assert.equal(SWIPE_MAX_DURATION_MS, 600);

assert.equal(decideSwipeDirection({ dx: -60, dy: 5, durationMs: 200, scrollable: null }), 1, 'swipe left advances');
assert.equal(decideSwipeDirection({ dx: 60, dy: 5, durationMs: 200, scrollable: null }), -1, 'swipe right goes back');
assert.equal(decideSwipeDirection({ dx: -47, dy: 0, durationMs: 200, scrollable: null }), 0, 'distance below 48px ignored');
assert.equal(decideSwipeDirection({ dx: -60, dy: 45, durationMs: 200, scrollable: null }), 0, 'vertical-dominant drag ignored');
assert.equal(decideSwipeDirection({ dx: -80, dy: 0, durationMs: 650, scrollable: null }), 0, 'slow drag > 600ms ignored');

// Scrollable child guard
assert.equal(
  decideSwipeDirection({
    dx: -70,
    dy: 0,
    durationMs: 200,
    scrollable: { startScrollLeft: 0, endScrollLeft: 40, scrollWidth: 500, clientWidth: 300 }
  }),
  0,
  'swipe blocked when scrollable child scrolled'
);
assert.equal(
  decideSwipeDirection({
    dx: -70,
    dy: 0,
    durationMs: 200,
    scrollable: { startScrollLeft: 0, endScrollLeft: 0, scrollWidth: 500, clientWidth: 300 }
  }),
  0,
  'swipe left blocked when scrollable child still has room to scroll right'
);
assert.equal(
  decideSwipeDirection({
    dx: 70,
    dy: 0,
    durationMs: 200,
    scrollable: { startScrollLeft: 100, endScrollLeft: 100, scrollWidth: 500, clientWidth: 300 }
  }),
  0,
  'swipe right blocked when scrollable child still has room to scroll left'
);
assert.equal(
  decideSwipeDirection({
    dx: -70,
    dy: 0,
    durationMs: 200,
    scrollable: { startScrollLeft: 200, endScrollLeft: 200, scrollWidth: 500, clientWidth: 300 }
  }),
  1,
  'swipe left allowed once scrollable child is at right edge'
);
assert.equal(
  decideSwipeDirection({
    dx: 70,
    dy: 0,
    durationMs: 200,
    scrollable: { startScrollLeft: 0, endScrollLeft: 0, scrollWidth: 500, clientWidth: 300 }
  }),
  -1,
  'swipe right allowed once scrollable child is at left edge'
);

const panelBoundary = { scrollWidth: 320, clientWidth: 320, parentElement: null };
const scrollBox = { scrollWidth: 640, clientWidth: 300, parentElement: panelBoundary };
const innerCell = { scrollWidth: 80, clientWidth: 80, parentElement: scrollBox };
assert.equal(findScrollableAncestor(innerCell, panelBoundary), scrollBox, 'finds horizontally scrollable ancestor');
assert.equal(findScrollableAncestor(panelBoundary, panelBoundary), null, 'stops at panel boundary');

console.log('Answer explanation and case panel swipe tests passed');
