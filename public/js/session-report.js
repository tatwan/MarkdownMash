// Pure model for the printable session report. It takes the payload of
// GET /api/admin/analytics/session/:code plus the host's export choices and
// returns plain data; rendering and printing live in session-report-view.js.
// Shared by the browser and test-session-report.js, so no DOM and no I/O.
(function attachSessionReport(root, factory) {
  const topicResultsModule = typeof module === 'object' && module.exports
    ? require('./topic-results')
    : root.MarkdownMashTopicResults;
  const api = factory(topicResultsModule);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MarkdownMashSessionReport = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function createSessionReport(topicResultsModule) {
  const NAME_MODES = ['full', 'top', 'hidden'];
  const TOP_PERFORMER_COUNT = 3;
  const RANKING_ROW_LIMIT = 10;
  // Page 2 holds a fixed number of rows; beyond this the hardest are shown.
  const QUESTION_ROW_LIMIT = 12;
  const SECTION_ROW_LIMIT = 6;
  const TOPIC_ROW_LIMIT = 10;
  const TEXT_LIMIT = 200;
  const NOTES_LIMIT = 400;
  const MISCONCEPTION_MIN_PERCENT = 25;
  const SCORE_BUCKETS = [
    { label: '0–20%', from: 0, to: 20 },
    { label: '20–40%', from: 20, to: 40 },
    { label: '40–60%', from: 40, to: 60 },
    { label: '60–80%', from: 60, to: 80 },
    { label: '80–100%', from: 80, to: 100 }
  ];

  // PostgreSQL returns COUNT/ROUND/AVG as strings; coerce at the boundary.
  function num(value) {
    if (value === null || value === undefined || value === '') return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  function cleanText(value, limit) {
    return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, limit);
  }

  // A question on one or two lines: its words and code without the Markdown
  // around them, so questions that share an opening can be told apart.
  function questionText(value, limit) {
    return cleanText(String(value ?? '')
      .replace(/^ {0,3}(?:`{3,}|~{3,}).*$/gm, ' ')
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/`/g, ''), limit);
  }

  function cleanNotes(value) {
    return String(value ?? '').replace(/\r\n?/g, '\n').trim().slice(0, NOTES_LIMIT);
  }

  // Full question text for the optional appendix: every question, graded or
  // not, in quiz order, with its Markdown kept so code and images survive.
  function buildQuestionList(analytics) {
    return questionOutline(analytics)
      .filter(Boolean)
      .map((q, position) => {
        const graded = q.type !== 'ungraded';
        return {
          index: q.index,
          label: graded ? `Q${q.gradedNumber ?? position + 1}` : null,
          graded,
          sectionTitle: q.sectionTitle ? cleanText(q.sectionTitle, TEXT_LIMIT) : null,
          tags: Array.isArray(q.tags) ? q.tags.filter(t => typeof t === 'string' && t.trim()) : [],
          text: String(q.text ?? '').replace(/\r\n?/g, '\n').trim(),
          explanation: typeof q.explanation === 'string' && q.explanation.trim()
            ? q.explanation.replace(/\r\n?/g, '\n').trim()
            : null
        };
      });
  }

  function round(value) {
    return value === null ? null : Math.round(value);
  }

  function percent(part, whole) {
    return whole > 0 ? (part * 100) / whole : 0;
  }

  function median(values) {
    if (values.length === 0) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  function difficultyFor(correctPercent) {
    if (correctPercent >= 70) return 'easy';
    if (correctPercent >= 40) return 'medium';
    return 'hard';
  }

  function plural(count, one, many) {
    return `${count} ${count === 1 ? one : many}`;
  }

  function listLabels(labels) {
    if (labels.length <= 1) return labels.join('');
    return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
  }

  function quote(text, limit = 60) {
    const clean = cleanText(text, TEXT_LIMIT);
    return `“${clean.length > limit ? `${clean.slice(0, limit - 1)}…` : clean}”`;
  }

  // The outline lists every quiz question, answered or not. Older payloads
  // without it fall back to the answered questions only.
  function questionOutline(analytics) {
    if (Array.isArray(analytics.outline) && analytics.outline.length > 0) {
      return analytics.outline;
    }
    return (analytics.questions || []).map(q => ({
      index: q.index,
      gradedNumber: q.gradedNumber,
      type: q.type,
      text: q.text,
      sectionTitle: q.sectionTitle ?? null,
      tags: Array.isArray(q.tags) ? q.tags : [],
      explanation: q.explanation ?? null
    }));
  }

  function buildQuestions(analytics, participantCount) {
    const statsByIndex = new Map((analytics.questions || []).map(q => [q.index, q]));

    return questionOutline(analytics)
      .filter(q => q && q.type !== 'ungraded')
      .map((outline, position) => {
        const stats = statsByIndex.get(outline.index) || {};
        const answered = num(stats.totalAnswers) || 0;
        const correct = num(stats.correctCount) || 0;
        const correctPercent = percent(correct, answered);
        const options = Array.isArray(stats.options) ? stats.options : [];
        const correctIndices = Array.isArray(stats.correctIndices) ? stats.correctIndices : [];

        let topWrong = null;
        (stats.optionDistribution || []).forEach(entry => {
          const optionIndex = num(entry.optionIndex);
          const count = num(entry.count) || 0;
          if (optionIndex === null || correctIndices.includes(optionIndex)) return;
          if (options[optionIndex] === undefined || count === 0) return;
          if (!topWrong || count > topWrong.count) {
            topWrong = { option: cleanText(options[optionIndex], TEXT_LIMIT), count };
          }
        });
        if (topWrong) topWrong.percent = Math.round(percent(topWrong.count, answered));

        const correctAnswer = correctIndices
          .map(i => options[i])
          .filter(option => option !== undefined)
          .map(option => cleanText(option, TEXT_LIMIT))
          .join(', ');

        return {
          index: outline.index,
          label: `Q${outline.gradedNumber ?? position + 1}`,
          text: questionText(outline.text || stats.text, TEXT_LIMIT),
          sectionTitle: outline.sectionTitle ? cleanText(outline.sectionTitle, TEXT_LIMIT) : null,
          tags: Array.isArray(outline.tags) ? outline.tags.filter(t => typeof t === 'string' && t.trim()) : [],
          answered,
          correct,
          answerRatePercent: Math.round(percent(answered, participantCount)),
          correctPercent: Math.round(correctPercent),
          avgResponseMs: num(stats.avgResponseTimeMs),
          difficulty: answered > 0 ? difficultyFor(correctPercent) : null,
          correctAnswer,
          topWrong
        };
      });
  }

  // Ranks match the analytics screen: correct answers, then average speed,
  // then name, so the report never disagrees with the live leaderboard.
  function rankParticipants(participants, gradedTotal, totalScore, passingPercent) {
    const pointsPerQuestion = gradedTotal > 0 ? totalScore / gradedTotal : 0;
    return [...participants]
      .map(p => ({
        name: cleanText(p.name, 80) || 'Participant',
        correct: num(p.correctCount) || 0,
        answered: num(p.questionsAnswered) || 0,
        avgResponseMs: num(p.avgResponseTimeMs),
        bestStreak: num(p.bestStreak) || 0
      }))
      .sort((a, b) => {
        if (b.correct !== a.correct) return b.correct - a.correct;
        const aTime = a.avgResponseMs ?? Number.POSITIVE_INFINITY;
        const bTime = b.avgResponseMs ?? Number.POSITIVE_INFINITY;
        if (aTime !== bTime) return aTime - bTime;
        return a.name.localeCompare(b.name);
      })
      .map((p, index) => {
        const scorePercent = percent(p.correct, gradedTotal);
        return {
          ...p,
          rank: index + 1,
          scorePercent: Math.round(scorePercent),
          rawScorePercent: scorePercent,
          points: Math.round(p.correct * pointsPerQuestion),
          passed: scorePercent >= passingPercent,
          finished: gradedTotal > 0 && p.answered >= gradedTotal
        };
      });
  }

  function displayName(participant, nameMode) {
    if (nameMode === 'full') return participant.name;
    if (nameMode === 'top' && participant.rank <= TOP_PERFORMER_COUNT) return participant.name;
    return `Participant ${participant.rank}`;
  }

  function buildSections(questions) {
    const byTitle = new Map();
    questions.forEach(q => {
      if (!q.sectionTitle) return;
      if (!byTitle.has(q.sectionTitle)) {
        byTitle.set(q.sectionTitle, { title: q.sectionTitle, questionCount: 0, answered: 0, correct: 0 });
      }
      const section = byTitle.get(q.sectionTitle);
      section.questionCount += 1;
      section.answered += q.answered;
      section.correct += q.correct;
    });
    return [...byTitle.values()].map(section => ({
      title: section.title,
      questionCount: section.questionCount,
      correctPercent: section.answered > 0 ? Math.round(percent(section.correct, section.answered)) : null
    }));
  }

  function buildReportTopics(outline, questionStats) {
    if (!topicResultsModule || typeof topicResultsModule.buildTopicResults !== 'function') {
      return { hasTags: false, minAnswers: 5, rows: [], untagged: null, hiddenCount: 0, allTopics: [] };
    }
    const result = topicResultsModule.buildTopicResults(outline, questionStats);
    if (!result.hasTags) {
      return {
        hasTags: false,
        minAnswers: result.minAnswers,
        rows: [],
        untagged: null,
        hiddenCount: 0,
        allTopics: []
      };
    }
    const rows = result.topics.slice(0, TOPIC_ROW_LIMIT);
    return {
      hasTags: true,
      minAnswers: result.minAnswers,
      rows,
      untagged: result.untagged,
      hiddenCount: Math.max(0, result.topics.length - rows.length),
      allTopics: result.topics
    };
  }

  function buildTakeaways({ kpis, questions, sections, topics, passingPercent }) {
    const takeaways = [];

    if (kpis.participants > 0) {
      takeaways.push(
        `${kpis.passedCount} of ${plural(kpis.participants, 'participant', 'participants')} ` +
        `(${kpis.passRatePercent}%) reached the ${passingPercent}% pass mark.`
      );
    }

    const answered = questions.filter(q => q.answered > 0);
    const hard = answered.filter(q => q.difficulty === 'hard');
    if (hard.length > 0) {
      const labels = hard.map(q => q.label);
      const shown = labels.length > 5 ? [...labels.slice(0, 5), `${labels.length - 5} more`] : labels;
      takeaways.push(
        `${plural(hard.length, 'question was', 'questions were')} answered correctly by fewer than 40% of the room: ` +
        `${listLabels(shown)}.`
      );
    } else if (answered.length > 0) {
      takeaways.push('Every question was answered correctly by at least 40% of the room.');
    }

    const misconception = answered
      .filter(q => q.topWrong && q.topWrong.percent >= MISCONCEPTION_MIN_PERCENT)
      .sort((a, b) => b.topWrong.percent - a.topWrong.percent)[0];
    if (misconception) {
      const correct = misconception.correctAnswer ? `; the correct answer is ${quote(misconception.correctAnswer, 40)}` : '';
      takeaways.push(
        `On ${misconception.label}, ${misconception.topWrong.percent}% chose ${quote(misconception.topWrong.option, 40)}${correct}.`
      );
    }

    const rated = sections.filter(s => s.correctPercent !== null);
    if (rated.length >= 2) {
      const sorted = [...rated].sort((a, b) => a.correctPercent - b.correctPercent);
      const weakest = sorted[0];
      const strongest = sorted[sorted.length - 1];
      if (weakest.correctPercent !== strongest.correctPercent) {
        takeaways.push(
          `${quote(weakest.title, 40)} was the weakest section at ${weakest.correctPercent}% correct; ` +
          `${quote(strongest.title, 40)} was the strongest at ${strongest.correctPercent}%.`
        );
      }
    }

    const ratedTopics = (topics && Array.isArray(topics.allTopics) ? topics.allTopics : [])
      .filter(t => !t.tooFewAnswers && t.correctPercent !== null);
    if (ratedTopics.length >= 2) {
      const sortedTopics = [...ratedTopics].sort((a, b) => a.correctPercent - b.correctPercent);
      const weakestTopic = sortedTopics[0];
      const strongestTopic = sortedTopics[sortedTopics.length - 1];
      if (weakestTopic.correctPercent !== strongestTopic.correctPercent) {
        takeaways.push(
          `${quote(weakestTopic.label, 40)} was the weakest topic at ${weakestTopic.correctPercent}% correct; ` +
          `${quote(strongestTopic.label, 40)} was the strongest at ${strongestTopic.correctPercent}%.`
        );
      }
    }

    if (kpis.participants > 0) {
      const unfinished = kpis.participants - kpis.completedCount;
      const scope = kpis.ungradedQuestions > 0 ? 'every graded question' : 'every question';
      takeaways.push(unfinished > 0
        ? `${plural(unfinished, 'participant', 'participants')} did not answer ${scope}.`
        : `Everyone answered ${scope}.`);
    }

    return takeaways;
  }

  function pickQuestionRows(questions) {
    if (questions.length <= QUESTION_ROW_LIMIT) {
      return { rows: questions, mode: 'all', hiddenCount: 0 };
    }
    const rows = [...questions]
      .sort((a, b) => {
        // Unanswered questions carry no signal; keep them after answered ones.
        if ((a.answered > 0) !== (b.answered > 0)) return a.answered > 0 ? -1 : 1;
        return a.correctPercent - b.correctPercent || a.index - b.index;
      })
      .slice(0, QUESTION_ROW_LIMIT);
    return { rows, mode: 'hardest', hiddenCount: questions.length - rows.length };
  }

  function buildSessionReport(analytics, options = {}) {
    const session = (analytics && analytics.session) || {};
    const participantsIn = Array.isArray(analytics && analytics.participants) ? analytics.participants : [];
    const nameMode = NAME_MODES.includes(options.nameMode) ? options.nameMode : 'full';
    const passingPercent = num(session.passingPercent) ?? 70;
    const totalScore = num(session.totalScore) || 100;

    const outline = questionOutline(analytics || {});
    const gradedTotal = num(session.totalQuestions) ?? outline.filter(q => q.type !== 'ungraded').length;
    const ungradedTotal = outline.filter(q => q.type === 'ungraded').length;

    const ranked = rankParticipants(participantsIn, gradedTotal, totalScore, passingPercent);
    const participantCount = ranked.length;
    const questions = buildQuestions(analytics || {}, participantCount);
    const sections = buildSections(questions);
    const topics = buildReportTopics(outline, (analytics && analytics.questions) || []);

    const scores = ranked.map(p => p.rawScorePercent);
    const passedCount = ranked.filter(p => p.passed).length;
    const completedCount = ranked.filter(p => p.finished).length;
    const times = ranked.map(p => p.avgResponseMs).filter(t => t !== null);

    const kpis = {
      participants: participantCount,
      gradedQuestions: gradedTotal,
      ungradedQuestions: ungradedTotal,
      avgScorePercent: participantCount > 0 ? round(scores.reduce((s, v) => s + v, 0) / participantCount) : null,
      medianScorePercent: round(median(scores)),
      passedCount,
      passRatePercent: participantCount > 0 ? Math.round(percent(passedCount, participantCount)) : null,
      completedCount,
      completionRatePercent: participantCount > 0 ? Math.round(percent(completedCount, participantCount)) : null,
      avgResponseMs: times.length > 0 ? Math.round(times.reduce((s, v) => s + v, 0) / times.length) : null,
      topScorePercent: participantCount > 0 ? ranked[0].scorePercent : null
    };

    const scoreBuckets = SCORE_BUCKETS.map(bucket => ({ ...bucket, count: 0 }));
    scores.forEach(score => {
      const index = Math.min(SCORE_BUCKETS.length - 1, Math.floor(score / 20));
      scoreBuckets[index].count += 1;
    });

    const people = ranked.map(p => ({
      rank: p.rank,
      name: displayName(p, nameMode),
      correct: p.correct,
      scorePercent: p.scorePercent,
      points: p.points,
      passed: p.passed,
      avgResponseMs: p.avgResponseMs,
      bestStreak: p.bestStreak
    }));

    const startedAt = session.startedAt || session.createdAt || null;
    const startMs = startedAt ? Date.parse(startedAt) : NaN;
    const endMs = session.endedAt ? Date.parse(session.endedAt) : NaN;
    const generatedAt = options.generatedAt === undefined ? Date.now() : options.generatedAt;

    return {
      meta: {
        title: cleanText(options.title, 120) || cleanText(session.quizTitle, 120) || 'Session report',
        subtitle: cleanText(options.subtitle, 160) || null,
        preparedBy: cleanText(options.preparedBy, 80) || null,
        notes: cleanNotes(options.notes) || null,
        code: session.code || null,
        courseName: cleanText(session.courseName, 80) || null,
        startedAt,
        endedAt: session.endedAt || null,
        durationMs: Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs ? endMs - startMs : null,
        generatedAt: options.showGeneratedAt === false ? null : generatedAt,
        passingPercent,
        totalScore,
        nameMode
      },
      questionList: options.includeQuestions === true ? buildQuestionList(analytics || {}) : null,
      kpis,
      scoreBuckets,
      questions,
      questionTable: pickQuestionRows(questions),
      sections: sections.slice(0, SECTION_ROW_LIMIT),
      topics,
      takeaways: buildTakeaways({ kpis, questions, sections, topics, passingPercent }),
      topPerformers: people.slice(0, TOP_PERFORMER_COUNT),
      ranking: {
        rows: people.slice(0, RANKING_ROW_LIMIT),
        hiddenCount: Math.max(0, people.length - RANKING_ROW_LIMIT)
      }
    };
  }

  return {
    buildSessionReport,
    NAME_MODES,
    QUESTION_ROW_LIMIT,
    RANKING_ROW_LIMIT,
    TOPIC_ROW_LIMIT,
    NOTES_LIMIT
  };
}));
