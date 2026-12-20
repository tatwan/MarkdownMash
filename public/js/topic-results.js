// Pure topic-tag aggregation shared by the server, browser analytics, live
// session summary, and printable session report. No DOM, no sockets, no I/O.
(function attachTopicResults(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MarkdownMashTopicResults = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function createTopicResults() {
  const MIN_TOPIC_ANSWERS = 5;
  const UNTAGGED_KEY = '__untagged__';
  const UNTAGGED_LABEL = 'Untagged';

  function difficultyFor(correctPercent) {
    if (correctPercent >= 70) return 'easy';
    if (correctPercent >= 40) return 'medium';
    return 'hard';
  }

  function num(value) {
    if (value === null || value === undefined || value === '') return 0;
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }

  function cleanTags(rawTags) {
    if (!Array.isArray(rawTags)) return [];
    const seen = new Set();
    const out = [];
    for (const raw of rawTags) {
      if (typeof raw !== 'string') continue;
      const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 40).trim();
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(cleaned);
    }
    return out;
  }

  function finalizeBucket(bucket) {
    const tooFewAnswers = bucket.answered < MIN_TOPIC_ANSWERS;
    const correctPercent = tooFewAnswers
      ? null
      : Math.round((bucket.correct * 100) / bucket.answered);
    return {
      key: bucket.key,
      label: bucket.label,
      isUntagged: Boolean(bucket.isUntagged),
      questionCount: bucket.questionCount,
      questionIndices: bucket.questionIndices,
      answered: bucket.answered,
      correct: bucket.correct,
      tooFewAnswers,
      correctPercent,
      difficulty: tooFewAnswers ? null : difficultyFor(correctPercent)
    };
  }

  function buildTopicResults(outline, questionStats) {
    const list = Array.isArray(outline) ? outline : [];
    const statsByIndex = new Map();
    if (Array.isArray(questionStats)) {
      for (const row of questionStats) {
        if (row && row.index !== undefined && row.index !== null) {
          statsByIndex.set(row.index, row);
        }
      }
    }

    const gradedQuestions = list
      .filter(q => q && q.type !== 'ungraded')
      .map((q, position) => {
        const idx = q.index !== undefined && q.index !== null ? q.index : position;
        const stats = statsByIndex.get(idx) || q;
        return {
          index: idx,
          tags: cleanTags(q.tags),
          answered: num(stats.totalAnswers ?? stats.answeredCount ?? stats.answered),
          correct: num(stats.correctCount ?? stats.correct)
        };
      });

    const hasTags = gradedQuestions.some(q => q.tags.length > 0);
    if (!hasTags) {
      return {
        hasTags: false,
        minAnswers: MIN_TOPIC_ANSWERS,
        topics: [],
        untagged: null
      };
    }

    const buckets = new Map();
    let untaggedBucket = null;

    for (const q of gradedQuestions) {
      if (q.tags.length === 0) {
        if (!untaggedBucket) {
          untaggedBucket = {
            key: UNTAGGED_KEY,
            label: UNTAGGED_LABEL,
            isUntagged: true,
            questionCount: 0,
            questionIndices: [],
            answered: 0,
            correct: 0
          };
        }
        untaggedBucket.questionCount += 1;
        untaggedBucket.questionIndices.push(q.index);
        untaggedBucket.answered += q.answered;
        untaggedBucket.correct += q.correct;
        continue;
      }

      for (const tag of q.tags) {
        const key = tag.toLowerCase();
        let bucket = buckets.get(key);
        if (!bucket) {
          bucket = {
            key,
            label: tag,
            isUntagged: false,
            questionCount: 0,
            questionIndices: [],
            answered: 0,
            correct: 0
          };
          buckets.set(key, bucket);
        }
        bucket.questionCount += 1;
        bucket.questionIndices.push(q.index);
        bucket.answered += q.answered;
        bucket.correct += q.correct;
      }
    }

    const topics = [...buckets.values()]
      .map(finalizeBucket)
      .sort((a, b) => {
        if (a.tooFewAnswers !== b.tooFewAnswers) return a.tooFewAnswers ? 1 : -1;
        if (!a.tooFewAnswers) {
          if (a.correctPercent !== b.correctPercent) return a.correctPercent - b.correctPercent;
          if (b.answered !== a.answered) return b.answered - a.answered;
        }
        return a.label.localeCompare(b.label);
      });

    return {
      hasTags: true,
      minAnswers: MIN_TOPIC_ANSWERS,
      topics,
      untagged: untaggedBucket ? finalizeBucket(untaggedBucket) : null
    };
  }

  return {
    MIN_TOPIC_ANSWERS,
    UNTAGGED_KEY,
    UNTAGGED_LABEL,
    difficultyFor,
    buildTopicResults
  };
}));
