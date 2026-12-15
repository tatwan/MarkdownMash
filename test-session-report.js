const assert = require('node:assert/strict');
const {
  buildSessionReport,
  QUESTION_ROW_LIMIT,
  RANKING_ROW_LIMIT,
  NOTES_LIMIT
} = require('./public/js/session-report');

// Shaped like GET /api/admin/analytics/session/:code, including the string
// numbers PostgreSQL returns for COUNT/ROUND/AVG.
function makeAnalytics(overrides = {}) {
  return {
    success: true,
    session: {
      code: 'ABC123',
      quizTitle: 'Safety Basics',
      courseName: 'Onboarding',
      sessionType: 'quiz',
      totalQuestions: 3,
      totalScore: 90,
      passingPercent: 70,
      createdAt: '2026-10-01T08:55:00.000Z',
      startedAt: '2026-10-01T09:00:00.000Z',
      endedAt: '2026-10-01T09:20:00.000Z'
    },
    outline: [
      { index: 0, gradedNumber: 1, type: 'graded', text: 'First?', sectionTitle: 'Module 1' },
      { index: 1, gradedNumber: null, type: 'ungraded', text: 'Warm-up?', sectionTitle: 'Module 1' },
      { index: 2, gradedNumber: 2, type: 'graded', text: 'Second?', sectionTitle: 'Module 2' },
      { index: 3, gradedNumber: 3, type: 'graded', text: 'Third?', sectionTitle: 'Module 2' }
    ],
    questions: [
      {
        index: 0, gradedNumber: 1, type: 'graded', text: 'First?',
        options: ['A', 'B', 'C'], correctIndices: [0],
        totalAnswers: '4', correctCount: '4', correctPercent: '100.0', avgResponseTimeMs: '3000',
        optionDistribution: [{ optionIndex: 0, count: '4' }]
      },
      {
        index: 1, gradedNumber: null, type: 'ungraded', text: 'Warm-up?',
        options: ['Yes', 'No'], correctIndices: [0],
        totalAnswers: '4', correctCount: '1', correctPercent: '25.0', avgResponseTimeMs: '2000',
        optionDistribution: [{ optionIndex: 0, count: '1' }, { optionIndex: 1, count: '3' }]
      },
      {
        index: 2, gradedNumber: 2, type: 'graded', text: 'Second?',
        options: ['Right', 'Tempting', 'Other'], correctIndices: [0],
        totalAnswers: '4', correctCount: '1', correctPercent: '25.0', avgResponseTimeMs: '8000',
        optionDistribution: [
          { optionIndex: 0, count: '1' },
          { optionIndex: 1, count: '2' },
          { optionIndex: 2, count: '1' }
        ]
      },
      {
        index: 3, gradedNumber: 3, type: 'graded', text: 'Third?',
        options: ['X', 'Y'], correctIndices: [1],
        totalAnswers: '3', correctCount: '2', correctPercent: '66.7', avgResponseTimeMs: '5000',
        optionDistribution: [{ optionIndex: 0, count: '1' }, { optionIndex: 1, count: '2' }]
      }
    ],
    participants: [
      { name: 'Dana', correctCount: 1, avgResponseTimeMs: '4000', questionsAnswered: 2, bestStreak: 1 },
      { name: 'Ada', correctCount: 3, avgResponseTimeMs: '5000', questionsAnswered: 3, bestStreak: 3 },
      { name: 'Cy', correctCount: 2, avgResponseTimeMs: '6000', questionsAnswered: 3, bestStreak: 2 },
      { name: 'Bo', correctCount: 1, avgResponseTimeMs: '3000', questionsAnswered: 3, bestStreak: 1 }
    ],
    ...overrides
  };
}

const NOW = Date.parse('2026-10-02T12:00:00.000Z');

// Header metadata: host choices win, quiz data fills the gaps.
{
  const report = buildSessionReport(makeAnalytics(), {
    title: '  Q4 Safety Review  ',
    subtitle: 'Warehouse team',
    preparedBy: 'Tarek',
    notes: 'Follow up on Module 2.\r\nNext week.',
    generatedAt: NOW
  });
  assert.equal(report.meta.title, 'Q4 Safety Review');
  assert.equal(report.meta.subtitle, 'Warehouse team');
  assert.equal(report.meta.preparedBy, 'Tarek');
  assert.equal(report.meta.notes, 'Follow up on Module 2.\nNext week.');
  assert.equal(report.meta.code, 'ABC123');
  assert.equal(report.meta.courseName, 'Onboarding');
  assert.equal(report.meta.durationMs, 20 * 60 * 1000);
  assert.equal(report.meta.generatedAt, NOW);
  assert.equal(report.meta.nameMode, 'full');
}

{
  const report = buildSessionReport(makeAnalytics(), { showGeneratedAt: false, generatedAt: NOW });
  assert.equal(report.meta.title, 'Safety Basics');
  assert.equal(report.meta.subtitle, null);
  assert.equal(report.meta.generatedAt, null, 'the generated date can be turned off');
  assert.equal(
    buildSessionReport(makeAnalytics(), { notes: 'x'.repeat(NOTES_LIMIT + 50) }).meta.notes.length,
    NOTES_LIMIT
  );
}

// KPIs use graded totals only, matching the analytics screen.
{
  const { kpis } = buildSessionReport(makeAnalytics(), { generatedAt: NOW });
  assert.equal(kpis.participants, 4);
  assert.equal(kpis.gradedQuestions, 3);
  assert.equal(kpis.ungradedQuestions, 1);
  // Scores: 100, 67, 33, 33 → mean 58.3, median 50.
  assert.equal(kpis.avgScorePercent, 58);
  assert.equal(kpis.medianScorePercent, 50);
  assert.equal(kpis.passedCount, 1);
  assert.equal(kpis.passRatePercent, 25);
  assert.equal(kpis.completedCount, 3);
  assert.equal(kpis.completionRatePercent, 75);
  assert.equal(kpis.avgResponseMs, 4500);
  assert.equal(kpis.topScorePercent, 100);
}

// Score buckets put 100% in the top bucket and count everyone once.
{
  const { scoreBuckets } = buildSessionReport(makeAnalytics());
  assert.deepEqual(scoreBuckets.map(b => b.count), [0, 2, 0, 1, 1]);
}

// Questions: graded only, quiz order, visible numbers from gradedNumber.
{
  const { questions } = buildSessionReport(makeAnalytics());
  assert.deepEqual(questions.map(q => q.label), ['Q1', 'Q2', 'Q3']);
  assert.deepEqual(questions.map(q => q.index), [0, 2, 3], 'question index is never a step or graded position');
  assert.deepEqual(questions.map(q => q.difficulty), ['easy', 'hard', 'medium']);
  assert.deepEqual(questions.map(q => q.correctPercent), [100, 25, 67]);
  assert.equal(questions[2].answerRatePercent, 75);
  assert.equal(questions[1].avgResponseMs, 8000);
  assert.deepEqual(questions[1].topWrong, { option: 'Tempting', count: 2, percent: 50 });
  assert.equal(questions[1].correctAnswer, 'Right');
  assert.equal(questions[0].topWrong, null, 'no wrong answers means no top wrong answer');
}

// A question nobody answered still appears, without a difficulty.
{
  const analytics = makeAnalytics();
  analytics.questions = analytics.questions.filter(q => q.index !== 3);
  const { questions, takeaways } = buildSessionReport(analytics);
  const unanswered = questions.find(q => q.index === 3);
  assert.equal(unanswered.answered, 0);
  assert.equal(unanswered.difficulty, null);
  assert.ok(takeaways.every(t => !t.includes('Q3')));
}

// Payloads from before the outline existed still produce a report.
{
  const analytics = makeAnalytics();
  delete analytics.outline;
  const { questions } = buildSessionReport(analytics);
  assert.deepEqual(questions.map(q => q.label), ['Q1', 'Q2', 'Q3']);
}

// Sections aggregate graded answers only.
{
  const { sections } = buildSessionReport(makeAnalytics());
  assert.deepEqual(sections, [
    { title: 'Module 1', questionCount: 1, correctPercent: 100 },
    { title: 'Module 2', questionCount: 2, correctPercent: 43 }
  ]);
  const flat = makeAnalytics();
  flat.outline = flat.outline.map(q => ({ ...q, sectionTitle: null }));
  assert.deepEqual(buildSessionReport(flat).sections, []);
}

// Takeaways are rule-based sentences in a stable order.
{
  const { takeaways } = buildSessionReport(makeAnalytics());
  assert.deepEqual(takeaways, [
    '1 of 4 participants (25%) reached the 70% pass mark.',
    '1 question was answered correctly by fewer than 40% of the room: Q2.',
    'On Q2, 50% chose “Tempting”; the correct answer is “Right”.',
    '“Module 2” was the weakest section at 43% correct; “Module 1” was the strongest at 100%.',
    '1 participant did not answer every graded question.'
  ]);
}

{
  const analytics = makeAnalytics();
  analytics.questions.forEach(q => {
    q.correctCount = q.totalAnswers;
    q.optionDistribution = q.correctIndices.map(i => ({ optionIndex: i, count: q.totalAnswers }));
  });
  analytics.participants.forEach(p => { p.correctCount = 3; p.questionsAnswered = 3; });
  const { takeaways } = buildSessionReport(analytics);
  assert.deepEqual(takeaways, [
    '4 of 4 participants (100%) reached the 70% pass mark.',
    'Every question was answered correctly by at least 40% of the room.',
    'Everyone answered every graded question.'
  ]);
}

// Ranking matches the screen: correct, then speed, then name.
{
  const report = buildSessionReport(makeAnalytics());
  assert.deepEqual(report.ranking.rows.map(p => p.name), ['Ada', 'Cy', 'Bo', 'Dana']);
  assert.deepEqual(report.ranking.rows.map(p => p.rank), [1, 2, 3, 4]);
  assert.equal(report.ranking.rows[0].points, 90);
  assert.equal(report.ranking.rows[1].points, 60);
  assert.equal(report.ranking.rows[0].passed, true);
  assert.equal(report.ranking.rows[1].passed, false);
  assert.equal(report.topPerformers.length, 3);
  assert.equal(report.ranking.hiddenCount, 0);
}

// Name modes control who is identified.
{
  const top = buildSessionReport(makeAnalytics(), { nameMode: 'top' });
  assert.deepEqual(top.ranking.rows.map(p => p.name), ['Ada', 'Cy', 'Bo', 'Participant 4']);
  const hidden = buildSessionReport(makeAnalytics(), { nameMode: 'hidden' });
  assert.deepEqual(hidden.topPerformers.map(p => p.name), ['Participant 1', 'Participant 2', 'Participant 3']);
  assert.ok(hidden.ranking.rows.every(p => /^Participant \d+$/.test(p.name)));
  assert.equal(buildSessionReport(makeAnalytics(), { nameMode: 'bogus' }).meta.nameMode, 'full');
}

// Large rooms and long quizzes stay within two pages.
{
  const analytics = makeAnalytics();
  analytics.participants = Array.from({ length: 25 }, (_, i) => ({
    name: `P${String(i).padStart(2, '0')}`, correctCount: i % 4, avgResponseTimeMs: '1000', questionsAnswered: 3
  }));
  analytics.session.totalQuestions = 20;
  analytics.outline = Array.from({ length: 20 }, (_, i) => ({
    index: i, gradedNumber: i + 1, type: 'graded', text: `Q ${i}`, sectionTitle: null
  }));
  analytics.questions = analytics.outline.map(q => ({
    ...q, options: ['A', 'B'], correctIndices: [0],
    totalAnswers: '10', correctCount: String(q.index % 11), optionDistribution: []
  }));
  const report = buildSessionReport(analytics);
  assert.equal(report.ranking.rows.length, RANKING_ROW_LIMIT);
  assert.equal(report.ranking.hiddenCount, 25 - RANKING_ROW_LIMIT);
  assert.equal(report.questionTable.mode, 'hardest');
  assert.equal(report.questionTable.rows.length, QUESTION_ROW_LIMIT);
  assert.equal(report.questionTable.hiddenCount, 20 - QUESTION_ROW_LIMIT);
  assert.equal(report.questionTable.rows[0].correctPercent, 0);
  assert.equal(report.questions.length, 20, 'the chart still shows every question');
}

// The question appendix is opt-in and lists every question in full.
{
  assert.equal(buildSessionReport(makeAnalytics()).questionList, null, 'off unless the host asks');
  assert.equal(buildSessionReport(makeAnalytics(), { includeQuestions: 'yes' }).questionList, null);

  const analytics = makeAnalytics();
  const longText = `Read this first.\r\n\r\n\`\`\`js\nconst total = 1;\n\`\`\`\n\n${'word '.repeat(200)}`;
  analytics.outline[2] = { ...analytics.outline[2], text: longText };
  const { questionList, questionTable } = buildSessionReport(analytics, { includeQuestions: true });
  assert.deepEqual(questionList.map(q => q.index), [0, 1, 2, 3], 'ungraded questions are included, in quiz order');
  assert.deepEqual(questionList.map(q => q.label), ['Q1', null, 'Q2', 'Q3']);
  assert.deepEqual(questionList.map(q => q.graded), [true, false, true, true]);
  assert.deepEqual(questionList.map(q => q.sectionTitle), ['Module 1', 'Module 1', 'Module 2', 'Module 2']);
  assert.equal(questionList[2].text, longText.replace(/\r\n/g, '\n').trim(), 'text is not shortened or flattened');
  assert.ok(questionList[2].text.includes('```js\nconst total = 1;\n```'));
  assert.ok(questionTable.rows[1].text.length <= 200, 'page 2 keeps its short form');
  assert.ok(!('options' in questionList[0]), 'answer options are not listed');
}

// Questions that open with the same words and differ in their code can be told
// apart in the table; the appendix keeps the Markdown.
{
  const outline = ['x = 5', 'x = 7'].map((code, index) => ({
    index, gradedNumber: index + 1, type: 'graded', sectionTitle: null,
    text: `What does \`print\` show?\n\n\`\`\`python\n${code}\nprint(x)\n\`\`\``
  }));
  const report = buildSessionReport(makeAnalytics({ outline }), { includeQuestions: true });
  assert.equal(report.questions[0].text, 'What does print show? x = 5 print(x)');
  assert.equal(report.questions[1].text, 'What does print show? x = 7 print(x)');
  assert.ok(report.questionList[0].text.includes('```python'));
  const picture = buildSessionReport(makeAnalytics({
    outline: [{ index: 0, gradedNumber: 1, type: 'graded', text: 'Name it ![A red bird](https://example.com/b.png)' }]
  }));
  assert.equal(picture.questions[0].text, 'Name it A red bird');
}

// An empty room produces a report without NaN.
{
  const analytics = makeAnalytics({ participants: [], questions: [] });
  const report = buildSessionReport(analytics);
  assert.equal(report.kpis.participants, 0);
  assert.equal(report.kpis.avgScorePercent, null);
  assert.equal(report.kpis.passRatePercent, null);
  assert.deepEqual(report.takeaways, []);
  assert.ok(!JSON.stringify(report).includes('NaN'));
}

console.log('session-report tests passed');
