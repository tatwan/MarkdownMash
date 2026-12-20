const assert = require('node:assert/strict');
const { parseQuizMarkdown, parseSurveyMarkdown } = require('./public/js/mash-parser');
const { normalizeStoredQuiz } = require('./quiz-structure');
const { getQuestionForParticipants } = require('./question-payload');
const { buildTopicResults, MIN_TOPIC_ANSWERS, UNTAGGED_KEY } = require('./public/js/topic-results');
const { buildFinaleSummary, buildLiveTopicResults } = require('./presentation');
const { buildSessionReport, TOPIC_ROW_LIMIT } = require('./public/js/session-report');
const { formatTagsCell, buildTopicCsvLines } = require('./csv-format');

// 1. Parser: basic, multi-tag, trimming, collapsing, trailing comma, dedup, cap at 3, max 40 chars.
const longTag = 'a'.repeat(55);
const quizMd = `# Python Basics
::tags=ignored-before-question

## Q1: Single tag
::tags=scope
- [x] A
- [ ] B

## Q2: Multiple tags, whitespace, trailing comma, case-insensitive dedup, cap at 3
::tags=  SQL   Joins , functions, sql joins, , third tag, fourth tag
- [x] A
- [ ] B

## Q3: Multiple ::tags= lines merged up to 3 and max 40 chars
::tags=one, two
::tags=ONE, ${longTag}, overflow
- [x] A
- [ ] B

## Q4: Ignored inside code fences and explanations
\`\`\`markdown
::tags=inside-code
\`\`\`
:::explanation
::tags=inside-explanation
:::
- [x] A
- [ ] B

## Q5: Empty tags directive consumed silently
::tags=
- [x] A
- [ ] B
`;

const parsed = parseQuizMarkdown(quizMd);
assert.equal(parsed.questions.length, 5);
assert.deepEqual(parsed.questions[0].tags, ['scope']);
assert.deepEqual(parsed.questions[1].tags, ['SQL Joins', 'functions', 'third tag']);
assert.deepEqual(parsed.questions[2].tags, ['one', 'two', 'a'.repeat(40)]);
assert.deepEqual(parsed.questions[3].tags, []);
assert.ok(parsed.questions[3].text.includes('::tags=inside-code'));
assert.ok(parsed.questions[3].explanation.includes('::tags=inside-explanation'));
assert.deepEqual(parsed.questions[4].tags, []);
assert.ok(!parsed.questions[4].text.includes('::tags='));

// 2. Parser: surveys ignore ::tags= silently and do not set question.tags.
const surveyMd = `# Pulse Check
## Q1: How confident do you feel?
::tags=confidence, mood
- Very
- Somewhat
`;
const parsedSurvey = parseSurveyMarkdown(surveyMd);
assert.equal(parsedSurvey.questions.length, 1);
assert.equal('tags' in parsedSurvey.questions[0], false);
assert.ok(!parsedSurvey.questions[0].text.includes('::tags='));

// 3. normalizeStoredQuiz: preserves tags and defaults missing tags to [] on legacy quiz_data.
const legacy = normalizeStoredQuiz({
  title: 'Old Quiz',
  questions: [{ id: 1, text: 'Legacy?', options: ['A', 'B'], correctIndices: [0] }]
});
assert.deepEqual(legacy.questions[0].tags, []);
const stored = normalizeStoredQuiz(parsed);
assert.deepEqual(stored.questions[0].tags, ['scope']);
assert.deepEqual(stored.questions[1].tags, ['SQL Joins', 'functions', 'third tag']);

// 4. question-payload.js: never leaks tags to participant phones.
const payload = getQuestionForParticipants(parsed.questions[0], parsed);
assert.equal('tags' in payload, false);

// 5. buildTopicResults: untagged quiz hides block.
const untaggedOnly = buildTopicResults(
  [{ index: 0, type: 'graded', tags: [] }, { index: 1, type: 'graded', tags: [] }],
  [{ index: 0, totalAnswers: 10, correctCount: 8 }, { index: 1, totalAnswers: 10, correctCount: 6 }]
);
assert.equal(untaggedOnly.hasTags, false);
assert.deepEqual(untaggedOnly.topics, []);
assert.equal(untaggedOnly.untagged, null);

// 6. buildTopicResults: ungraded questions excluded even if tagged.
const onlyUngradedTagged = buildTopicResults(
  [{ index: 0, type: 'ungraded', tags: ['warmup'] }, { index: 1, type: 'graded', tags: [] }],
  [{ index: 0, totalAnswers: 10, correctCount: 10 }, { index: 1, totalAnswers: 10, correctCount: 5 }]
);
assert.equal(onlyUngradedTagged.hasTags, false);

// 7. buildTopicResults: multi-tag roll-up, first-seen casing, threshold 4 vs 5, sorting, mixed Untagged row.
assert.equal(MIN_TOPIC_ANSWERS, 5);
const outline = [
  { index: 0, type: 'graded', tags: ['SQL Joins', 'Scope'] },
  { index: 1, type: 'graded', tags: ['sql joins'] },
  { index: 2, type: 'graded', tags: ['Closures'] },
  { index: 3, type: 'graded', tags: [] },
  { index: 4, type: 'ungraded', tags: ['Scope'] } // must be ignored
];
const stats = [
  { index: 0, totalAnswers: 5, correctCount: 1 }, // 20%
  { index: 1, totalAnswers: 5, correctCount: 4 }, // 80% -> SQL Joins = 5/10 = 50% (medium), Scope = 1/5 = 20% (hard)
  { index: 2, totalAnswers: 4, correctCount: 4 }, // 4 answers -> tooFewAnswers!
  { index: 3, totalAnswers: 6, correctCount: 5 }, // Untagged = 5/6 = 83% (easy)
  { index: 4, totalAnswers: 20, correctCount: 20 } // ungraded, excluded!
];
const topicRes = buildTopicResults(outline, stats);
assert.equal(topicRes.hasTags, true);
assert.equal(topicRes.topics.length, 3);

// Sorted hardest-first, then tooFewAnswers alphabetical.
assert.equal(topicRes.topics[0].label, 'Scope');
assert.equal(topicRes.topics[0].questionCount, 1);
assert.equal(topicRes.topics[0].answered, 5);
assert.equal(topicRes.topics[0].correct, 1);
assert.equal(topicRes.topics[0].tooFewAnswers, false);
assert.equal(topicRes.topics[0].correctPercent, 20);
assert.equal(topicRes.topics[0].difficulty, 'hard');

assert.equal(topicRes.topics[1].label, 'SQL Joins'); // first-seen casing preserved
assert.equal(topicRes.topics[1].questionCount, 2);
assert.equal(topicRes.topics[1].answered, 10);
assert.equal(topicRes.topics[1].correct, 5);
assert.equal(topicRes.topics[1].correctPercent, 50);
assert.equal(topicRes.topics[1].difficulty, 'medium');

assert.equal(topicRes.topics[2].label, 'Closures');
assert.equal(topicRes.topics[2].answered, 4);
assert.equal(topicRes.topics[2].tooFewAnswers, true);
assert.equal(topicRes.topics[2].correctPercent, null);
assert.equal(topicRes.topics[2].difficulty, null);

assert.ok(topicRes.untagged);
assert.equal(topicRes.untagged.key, UNTAGGED_KEY);
assert.equal(topicRes.untagged.label, 'Untagged');
assert.equal(topicRes.untagged.isUntagged, true);
assert.equal(topicRes.untagged.answered, 6);
assert.equal(topicRes.untagged.correctPercent, 83);
assert.equal(topicRes.untagged.difficulty, 'easy');

// 8. Live session summary (presentation.js)
const liveSession = {
  quiz: {
    title: 'Live Topic Quiz',
    totalScore: 100,
    questions: [
      { id: 1, index: 0, type: 'graded', text: 'Q1', options: ['A', 'B'], correctIndices: [0], tags: ['scope'] },
      { id: 2, index: 1, type: 'graded', text: 'Q2', options: ['A', 'B'], correctIndices: [1], tags: ['lists'] }
    ]
  },
  participants: {
    p1: { id: 'p1', name: 'P1', correctCount: 1, answers: { 1: 1, 2: 1 } },
    p2: { id: 'p2', name: 'P2', correctCount: 1, answers: { 1: 1, 2: 1 } },
    p3: { id: 'p3', name: 'P3', correctCount: 1, answers: { 1: 1, 2: 1 } },
    p4: { id: 'p4', name: 'P4', correctCount: 2, answers: { 1: 0, 2: 1 } },
    p5: { id: 'p5', name: 'P5', correctCount: 2, answers: { 1: 0, 2: 1 } }
  }
};
const liveTopics = buildLiveTopicResults(liveSession);
assert.equal(liveTopics.hasTags, true);
assert.equal(liveTopics.topics[0].label, 'scope');
assert.equal(liveTopics.topics[0].correctPercent, 40);
assert.equal(liveTopics.topics[1].label, 'lists');
assert.equal(liveTopics.topics[1].correctPercent, 100);
const finale = buildFinaleSummary(liveSession);
assert.deepEqual(finale.topics, liveTopics);

// 9. PDF session-report.js: includes topics + takeaway when tagged; omits on untagged.
const taggedReport = buildSessionReport({
  session: { code: 'ABC123', quizTitle: 'Python', totalQuestions: 2, totalScore: 100, passingPercent: 70 },
  outline: [
    { index: 0, gradedNumber: 1, type: 'graded', text: 'Q1', tags: ['scope'] },
    { index: 1, gradedNumber: 2, type: 'graded', text: 'Q2', tags: ['lists'] }
  ],
  questions: [
    { index: 0, gradedNumber: 1, type: 'graded', text: 'Q1', totalAnswers: 10, correctCount: 3, options: ['A', 'B'], correctIndices: [0] },
    { index: 1, gradedNumber: 2, type: 'graded', text: 'Q2', totalAnswers: 10, correctCount: 9, options: ['A', 'B'], correctIndices: [0] }
  ],
  participants: [{ name: 'Alex', correctCount: 1, questionsAnswered: 2 }]
}, { includeQuestions: true });
assert.equal(taggedReport.topics.hasTags, true);
assert.equal(taggedReport.topics.rows.length, 2);
assert.equal(TOPIC_ROW_LIMIT, 10);
assert.deepEqual(taggedReport.questions[0].tags, ['scope']);
assert.deepEqual(taggedReport.questionList[0].tags, ['scope']);
assert.ok(taggedReport.takeaways.some(t => t.includes('“scope” was the weakest topic at 30% correct; “lists” was the strongest at 90%.')));

const untaggedReport = buildSessionReport({
  session: { code: 'OLD123', quizTitle: 'Old', totalQuestions: 1, totalScore: 100, passingPercent: 70 },
  outline: [{ index: 0, gradedNumber: 1, type: 'graded', text: 'Q1' }],
  questions: [{ index: 0, gradedNumber: 1, type: 'graded', text: 'Q1', totalAnswers: 10, correctCount: 8, options: ['A', 'B'], correctIndices: [0] }],
  participants: [{ name: 'Alex', correctCount: 1, questionsAnswered: 1 }]
});
assert.equal(untaggedReport.topics.hasTags, false);
assert.ok(!untaggedReport.takeaways.some(t => t.includes('weakest topic')));

// 10. CSV format helpers.
assert.equal(formatTagsCell(['scope', 'functions']), 'scope; functions');
assert.equal(formatTagsCell([]), '');
assert.deepEqual(buildTopicCsvLines(untaggedOnly), []);
const csvLines = buildTopicCsvLines(topicRes);
assert.equal(csvLines[1], 'Results by Topic');
assert.equal(csvLines[2], 'Topic,Questions,Graded Answers,Correct Answers,Accuracy %,Status');
assert.equal(csvLines[3], 'Scope,1,5,1,20%,Hard');
assert.equal(csvLines[4], 'SQL Joins,2,10,5,50%,Medium');
assert.equal(csvLines[5], 'Closures,1,4,4,,Too few answers');
assert.equal(csvLines[6], 'Untagged,1,6,5,83%,Easy');

console.log('Topic tags and results by topic tests passed');
