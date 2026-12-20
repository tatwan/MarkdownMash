// Values and summary blocks in the results CSV. Pure: no database, no request.
const { escapeCSV } = require('./security-utils');

// "2026-12-15 12:47:27" in UTC: spreadsheets read it as a date and time, and it
// sorts correctly even as plain text.
function formatCsvTime(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 19).replace('T', ' ');
}

function formatTagsCell(tags) {
  if (!Array.isArray(tags) || tags.length === 0) return '';
  return tags.join('; ');
}

const TOPIC_DIFFICULTY_LABELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

// Appended at the end of a quiz CSV export only when at least one graded
// question carries a tag.
function buildTopicCsvLines(topicResults) {
  if (!topicResults || !topicResults.hasTags) return [];
  const rows = [...(topicResults.topics || [])];
  if (topicResults.untagged) rows.push(topicResults.untagged);
  if (rows.length === 0) return [];

  const lines = [
    '',
    'Results by Topic',
    'Topic,Questions,Graded Answers,Correct Answers,Accuracy %,Status'
  ];
  for (const row of rows) {
    const accuracy = row.tooFewAnswers ? '' : `${row.correctPercent}%`;
    const status = row.tooFewAnswers
      ? 'Too few answers'
      : (TOPIC_DIFFICULTY_LABELS[row.difficulty] || '');
    lines.push([
      escapeCSV(row.label),
      row.questionCount,
      row.answered,
      row.correct,
      accuracy,
      escapeCSV(status)
    ].join(','));
  }
  return lines;
}

module.exports = { formatCsvTime, formatTagsCell, buildTopicCsvLines };
