const markdown = MarkdownMashMarkdown;

const sessionInputSection = document.getElementById('session-input-section');
const sessionError = document.getElementById('session-error');
const waitingSection = document.getElementById('waiting-section');
const sessionEndedSection = document.getElementById('session-ended-section');
const sessionEndedMessage = document.getElementById('session-ended-message');
const getreadySection = document.getElementById('getready-section');
const questionSection = document.getElementById('question-section');
const resultsSection = document.getElementById('results-section');
const endedSection = document.getElementById('ended-section');
const quizTitle = document.getElementById('quiz-title');
const sessionCodeDisplay = document.getElementById('session-code-display');
const participantCount = document.getElementById('participant-count');
const participantLabel = document.getElementById('participant-label');
const joinUrl = document.getElementById('join-url');
const qrCodeImg = document.getElementById('qr-code');
const currentQNum = document.getElementById('current-q-num');
const totalQNum = document.getElementById('total-q-num');
const answeredCount = document.getElementById('answered-count');
const totalParticipants = document.getElementById('total-participants');
const timer = document.getElementById('timer');
const timerProgress = document.getElementById('timer-progress');
const questionText = document.getElementById('question-text');
const questionReferences = document.getElementById('question-text-references');
const optionsContainer = document.getElementById('options-container');
const resultQNum = document.getElementById('result-q-num');
const resultQuestionText = document.getElementById('result-question-text');
const correctCount = document.getElementById('correct-count');
const totalAnswered = document.getElementById('total-answered');
const answerDistribution = document.getElementById('answer-distribution');
const correctResponders = document.getElementById('correct-responders');
const momentCard = document.getElementById('moment-card');
const momentIconUse = document.getElementById('moment-icon-use');
const momentEyebrow = document.getElementById('moment-eyebrow');
const momentMessage = document.getElementById('moment-message');
const leadChangeScene = document.getElementById('lead-change-scene');
const leadOutgoingSidekick = document.getElementById('lead-outgoing-sidekick');
const leadIncomingSidekick = document.getElementById('lead-incoming-sidekick');
const podiumScene = document.getElementById('podium-scene');
const hardestScene = document.getElementById('hardest-scene');
const podiumStage = document.getElementById('podium-stage');
const runnersUp = document.getElementById('runners-up');
const hardestQuestions = document.getElementById('hardest-questions');
const confettiField = document.getElementById('confetti-field');
const finaleSubtitle = document.getElementById('finale-subtitle');
const finaleReplayBtn = document.getElementById('finale-replay-btn');
const finaleNextBtn = document.getElementById('finale-next-btn');
const finaleProgress = document.getElementById('finale-progress');
const allAnsweredBanner = document.getElementById('all-answered-banner');
const presenterTimerRing = document.querySelector('.presenter-timer-ring');
const presenterExplanation = document.getElementById('presenter-explanation');
const presenterExplanationBody = document.getElementById('presenter-explanation-body');
const presenterNextCountdown = document.getElementById('presenter-next-countdown');
const presenterQnum = document.getElementById('presenter-qnum');
const presenterQbadge = document.getElementById('presenter-qbadge');
const sectionIntroSection = document.getElementById('section-intro-section');
const presenterSectionEyebrow = document.getElementById('presenter-section-eyebrow');
const presenterSectionTitle = document.getElementById('presenter-section-title');
const presenterSectionSubtitle = document.getElementById('presenter-section-subtitle');
const presenterSectionCountdown = document.getElementById('presenter-section-countdown');
const surveyLockedSection = document.getElementById('survey-locked-section');
const surveyLockedCount = document.getElementById('survey-locked-count');
const surveyLockedProgress = document.getElementById('survey-locked-progress');
const surveyNextCountdown = document.getElementById('survey-next-countdown');
const surveyFinaleSection = document.getElementById('survey-finale-section');
const surveyFinaleTitle = document.getElementById('survey-finale-title');
const surveyFinaleSubtitle = document.getElementById('survey-finale-subtitle');
const surveyFinaleRate = document.getElementById('survey-finale-rate');
const surveyFinaleProgress = document.getElementById('survey-finale-progress');
const surveyFinaleResponseCount = document.getElementById('survey-finale-response-count');
const surveyFinaleQuestion = document.getElementById('survey-finale-question');
const surveyFinaleTopChoice = document.getElementById('survey-finale-top-choice');
const surveyFinaleDistribution = document.getElementById('survey-finale-distribution');
const surveyFinalePrev = document.getElementById('survey-finale-prev');
const surveyFinaleNext = document.getElementById('survey-finale-next');
const surveyFinaleDots = document.getElementById('survey-finale-dots');

let socket = null;
let sessionCode = null;
let presenterToken = null;
let currentQuestion = null;
let timerInterval = null;
let highlightInterval = null;
let timerDuration = 20;
let finaleData = null;
let finaleTimeouts = [];
let presenterNextInterval = null;
let presenterSectionTimer = null;
let presenterSectionExitTimer = null;
let currentSessionMode = 'quiz';
let surveyFinaleIndex = 0;

function iconHref(icon) {
  return `/assets/icons.svg#${icon}`;
}

function sidekickAsset(id, size = 128) {
  return `/assets/sidekicks/webp/${size}/${encodeURIComponent(id)}.webp`;
}

function init() {
  createConfetti();
  const fragment = new URLSearchParams(window.location.hash.slice(1));
  const query = new URLSearchParams(window.location.search);
  const urlSessionCode = fragment.get('session') || query.get('session');
  const fragmentToken = fragment.get('token');
  if (urlSessionCode) {
    const code = urlSessionCode.toUpperCase();
    const tokenKey = `markdownMashPresenterToken:${code}`;
    presenterToken = fragmentToken || sessionStorage.getItem(tokenKey);
    if (fragmentToken) {
      sessionStorage.setItem(tokenKey, fragmentToken);
      history.replaceState(null, '', `/present.html?session=${encodeURIComponent(code)}`);
    }
    joinSession(code);
  }
}

async function joinSession(code) {
  sessionCode = code;
  presenterToken = presenterToken
    || sessionStorage.getItem(`markdownMashPresenterToken:${code}`);

  if (!presenterToken) {
    showSessionError('Open this presenter from the instructor studio for secure access.');
    return;
  }

  try {
    const response = await fetch(`/api/session/${code}/qr`);
    const data = await response.json();

    if (!data.success) {
      showSessionError(data.error || 'Session not found');
      return;
    }

    sessionCodeDisplay.textContent = code;
    joinUrl.textContent = formatJoinDestination(data.joinUrl);
    if (data.qrCode) {
      qrCodeImg.src = data.qrCode;
    }

    hideAllSections();
    waitingSection.classList.remove('hidden');
    initSocket();
  } catch (error) {
    showSessionError('Connection error. Please try again.');
  }
}

function initSocket() {
  if (socket) socket.disconnect();
  socket = io({
    auth: {
      token: presenterToken
    }
  });

  socket.on('connect', () => {
    socket.emit('presenter_join', sessionCode);
  });

  socket.on('session_invalid', data => {
    hideAllSections();
    sessionEndedMessage.textContent = data.message || 'Session not found';
    sessionEndedSection.classList.remove('hidden');
  });

  socket.on('presenter_unauthorized', data => {
    hideAllSections();
    sessionEndedMessage.textContent = data.message
      || 'Open this presenter from the instructor studio.';
    sessionEndedSection.classList.remove('hidden');
  });

  socket.on('session_ended', data => {
    clearPresenterTimers();
    hideAllSections();
    sessionEndedMessage.textContent = data.message || 'This session has ended.';
    sessionEndedSection.classList.remove('hidden');
  });

  socket.on('trial_expired', data => {
    clearPresenterTimers();
    hideAllSections();
    sessionEndedMessage.textContent = data.message || 'This temporary practice room has expired.';
    sessionEndedSection.classList.remove('hidden');
  });

  socket.on('participant_joined', data => {
    updateParticipantCount(data.count);
  });

  socket.on('participant_kicked', data => {
    updateParticipantCount(data.count);
  });

  socket.on('sidekicks_setting_changed', data => {
    document.body.classList.toggle('sidekicks-disabled', data.enabled === false);
  });

  socket.on('quiz_loaded', data => {
    quizTitle.textContent = data.title;
    if (data.sessionCode) sessionCodeDisplay.textContent = data.sessionCode;
  });

  socket.on('quiz_started', data => {
    currentSessionMode = data.mode === 'survey' ? 'survey' : 'quiz';
    quizTitle.textContent = data.title;
    totalQNum.textContent = data.totalQuestions;
    hideAllSections();
    getreadySection.classList.remove('hidden');
  });

  socket.on('section_started', data => {
    clearPresenterTimers();
    hideAllAnsweredBanner();
    stopPresenterNextCountdown();
    stopPresenterSectionCountdown();

    presenterSectionEyebrow.textContent = `Section ${data.stepNumber} of ${data.totalSections}`;
    presenterSectionTitle.textContent = data.title;
    presenterSectionSubtitle.textContent = data.subtitle || '';
    presenterSectionSubtitle.classList.toggle('hidden', !data.subtitle);
    sectionIntroSection.classList.remove('curtain-opening');

    startPresenterSectionCountdown(data.autopilotNextInMs);

    hideAllSections();
    sectionIntroSection.classList.remove('hidden');
  });

  socket.on('question_started', data => {
    const leavingSection = !sectionIntroSection.classList.contains('hidden');
    clearPresenterTimers();
    hideAllAnsweredBanner();
    stopPresenterNextCountdown();
    stopPresenterSectionCountdown();
    currentQuestion = data.question;
    currentSessionMode = data.mode === 'survey' ? 'survey' : currentSessionMode;
    timerDuration = Math.max(1, data.timeRemaining);
    const isUngraded = data.question.type === 'ungraded' && data.mode !== 'survey';
    presenterQnum.classList.toggle('hidden', isUngraded);
    presenterQbadge.classList.toggle('hidden', !isUngraded);
    if (!isUngraded) {
      currentQNum.textContent = data.questionNumber;
      totalQNum.textContent = data.totalQuestions;
    }
    questionText.innerHTML = markdown.block(data.question.text);
    MarkdownMashReferences.render(questionReferences, data.question.caseStudy);
    fitQuestionMaterial();
    answeredCount.textContent = '0';
    renderOptions(data.question.options);
    startTimer(data.timeRemaining);
    hideAllSections();
    questionSection.classList.remove('hidden');
    if (leavingSection && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      sectionIntroSection.classList.add('curtain-opening');
      sectionIntroSection.classList.remove('hidden');
      presenterSectionExitTimer = setTimeout(() => {
        sectionIntroSection.classList.add('hidden');
        sectionIntroSection.classList.remove('curtain-opening');
        presenterSectionExitTimer = null;
      }, 640);
    }
  });

  socket.on('answer_received', data => {
    answeredCount.textContent = data.answeredCount;
    totalParticipants.textContent = data.totalParticipants;
  });

  socket.on('all_answered', () => {
    showAllAnsweredBanner();
  });

  socket.on('question_ended', data => {
    clearPresenterTimers();
    hideAllAnsweredBanner();
    startPresenterNextCountdown(data.autopilotNextInMs);
    if (data.question) currentQuestion = data.question;
    if (!currentQuestion && data.mode !== 'survey') return;

    if (data.mode === 'survey') {
      if (presenterExplanation) {
        presenterExplanationBody.innerHTML = '';
        presenterExplanation.classList.add('hidden');
      }
      surveyLockedCount.textContent = `${data.answered || 0} ${Number(data.answered) === 1 ? 'response' : 'responses'} recorded anonymously.`;
      surveyLockedProgress.textContent = `Question ${data.questionNumber || 1} of ${data.totalQuestions || 1}`;
      hideAllSections();
      surveyLockedSection.classList.remove('hidden');
      return;
    }

    resultQNum.textContent = data.questionNumber || currentQNum.textContent;
    resultQuestionText.innerHTML = markdown.block(currentQuestion.text);

    const correctAnswers = data.stats.counts.reduce(
      (sum, count, index) => sum + (data.correctIndices.includes(index) ? count : 0),
      0
    );
    correctCount.textContent = correctAnswers;
    totalAnswered.textContent = data.stats.totalAnswered;

    renderAnswerDistribution(data);
    renderCorrectResponders(data.presentation?.correctParticipants || []);
    startHighlightRotation(data.presentation?.highlights || []);

    if (presenterExplanation && presenterExplanationBody) {
      const explanationText = typeof data.explanation === 'string'
        ? data.explanation.trim()
        : (typeof currentQuestion?.explanation === 'string' ? currentQuestion.explanation.trim() : '');
      if (explanationText) {
        presenterExplanationBody.innerHTML = markdown.block(explanationText);
        presenterExplanation.classList.remove('hidden');
      } else {
        presenterExplanationBody.innerHTML = '';
        presenterExplanation.classList.add('hidden');
      }
    }

    hideAllSections();
    resultsSection.classList.remove('hidden');
  });

  socket.on('quiz_ended', data => {
    clearPresenterTimers();
    if (data.mode === 'survey') {
      showSurveyFinale(data);
      return;
    }
    showFinale(data);
  });
}

function formatJoinDestination(url) {
  try {
    return new URL(url).host;
  } catch (error) {
    return url;
  }
}

function updateParticipantCount(count) {
  const normalizedCount = Math.max(0, Number(count) || 0);
  const changed = participantCount.textContent !== String(normalizedCount);

  participantCount.textContent = normalizedCount;
  participantLabel.textContent = normalizedCount === 1
    ? 'participant joined'
    : 'participants joined';
  totalParticipants.textContent = normalizedCount;

  if (changed) {
    const counter = participantCount.closest('.participant-counter');
    counter.classList.remove('participant-count-updated');
    void counter.offsetWidth;
    counter.classList.add('participant-count-updated');
  }
}

function renderOptions(options) {
  optionsContainer.innerHTML = '';
  options.forEach((option, index) => {
    const item = document.createElement('div');
    item.className = 'presenter-option';
    item.innerHTML = `
      <span class="option-letter">${String.fromCharCode(65 + index)}</span>
      <span class="option-text">${markdown.inline(option)}</span>
    `;
    optionsContainer.appendChild(item);
  });
}

// A question with something to read gets the timer in the top bar and code that
// is sized by its number of lines, so the answers stay on the screen.
const QUESTION_MATERIAL = 'pre, table, img, blockquote, ul, ol, .katex-display';

function fitQuestionMaterial() {
  const hasMaterial = Boolean(questionText.querySelector(QUESTION_MATERIAL)) || !questionReferences.hidden;
  const codeLines = [...questionText.querySelectorAll('pre')]
    .reduce((sum, block) => sum + block.textContent.trimEnd().split('\n').length, 0);
  questionSection.classList.toggle('question-with-material', hasMaterial);
  questionSection.style.setProperty('--code-lines', Math.max(1, codeLines));
}

function startTimer(seconds) {
  let remaining = Math.max(0, seconds);
  const circumference = 2 * Math.PI * 45;
  timerProgress.style.strokeDasharray = circumference;
  timerProgress.style.strokeDashoffset = 0;
  timer.textContent = remaining;
  timer.classList.remove('urgent');
  timerProgress.classList.remove('urgent');

  timerInterval = setInterval(() => {
    remaining--;
    timer.textContent = Math.max(0, remaining);
    const progress = Math.max(0, remaining) / timerDuration;
    timerProgress.style.strokeDashoffset = circumference * (1 - progress);

    if (remaining <= 5) {
      timer.classList.add('urgent');
      timerProgress.classList.add('urgent');
    }
    if (remaining <= 0) clearInterval(timerInterval);
  }, 1000);
}

function renderAnswerDistribution(data) {
  answerDistribution.innerHTML = '';
  const counts = data.stats.counts;
  const total = Math.max(1, data.stats.totalParticipants || data.stats.totalAnswered);
  const maxCount = Math.max(1, ...counts);

  currentQuestion.options.forEach((option, index) => {
    const count = counts[index] || 0;
    const percent = Math.round((count / total) * 100);
    const isCorrect = data.correctIndices.includes(index);
    const row = document.createElement('div');
    row.className = `answer-bar-row${isCorrect ? ' correct' : ''}`;

    row.innerHTML = `
      <div class="answer-bar-label">
        <span class="answer-letter">${String.fromCharCode(65 + index)}</span>
        <span class="answer-copy">${markdown.inline(option)}</span>
        ${isCorrect ? `
          <svg class="answer-check" aria-label="Correct answer">
            <use href="/assets/icons.svg#check-circle"></use>
          </svg>
        ` : ''}
      </div>
      <div class="answer-bar-track">
        <div class="answer-bar-fill" style="--bar-width: ${(count / maxCount) * 100}%"></div>
        <span class="answer-bar-value">${count} · ${percent}%</span>
      </div>
    `;
    answerDistribution.appendChild(row);
  });
}

function showSurveyFinale(data) {
  finaleData = data || { mode: 'survey', questions: [] };
  currentSessionMode = 'survey';
  surveyFinaleIndex = 0;
  hideAllSections();
  surveyFinaleSection.classList.remove('hidden');
  surveyFinaleTitle.textContent = data.quizTitle || 'What the room said';
  surveyFinaleSubtitle.textContent = `${data.participantCount || 0} ${Number(data.participantCount) === 1 ? 'participant' : 'participants'} · answers stay anonymous`;
  surveyFinaleRate.textContent = `${data.responseRate || 0}%`;
  renderSurveyFinaleQuestion();
}

function renderSurveyFinaleQuestion() {
  const questions = finaleData?.questions || [];
  if (questions.length === 0) {
    surveyFinaleProgress.textContent = 'No questions';
    surveyFinaleResponseCount.textContent = '0 responses';
    surveyFinaleQuestion.textContent = 'No responses were recorded.';
    surveyFinaleTopChoice.textContent = '';
    surveyFinaleDistribution.innerHTML = '';
    surveyFinalePrev.disabled = true;
    surveyFinaleNext.disabled = true;
    return;
  }

  surveyFinaleIndex = Math.max(0, Math.min(surveyFinaleIndex, questions.length - 1));
  const question = questions[surveyFinaleIndex];
  surveyFinaleProgress.textContent = `Question ${surveyFinaleIndex + 1} of ${questions.length}`;
  surveyFinaleResponseCount.textContent = `${question.responseCount || 0} ${Number(question.responseCount) === 1 ? 'response' : 'responses'}`;
  surveyFinaleQuestion.textContent = question.text || `Question ${surveyFinaleIndex + 1}`;

  if ((question.topOptions || []).length > 1) {
    surveyFinaleTopChoice.textContent = `Top choice: tie between ${question.topOptions.join(' and ')}`;
  } else if (question.topOptions?.length === 1) {
    surveyFinaleTopChoice.textContent = `Most popular: ${question.topOptions[0]}`;
  } else {
    surveyFinaleTopChoice.textContent = 'No responses recorded';
  }

  surveyFinaleDistribution.innerHTML = '';
  (question.options || []).forEach((option, optionIndex) => {
    const distribution = question.optionDistribution?.[optionIndex] || { count: 0, percent: 0 };
    const row = document.createElement('div');
    row.className = question.topOptionIndices?.includes(optionIndex)
      ? 'survey-finale-option is-top'
      : 'survey-finale-option';
    row.innerHTML = `
      <div class="survey-finale-option-heading">
        <span><strong>${String.fromCharCode(65 + optionIndex)}.</strong> ${markdown.inline(option)}</span>
        <strong>${distribution.count} · ${distribution.percent}%</strong>
      </div>
      <div class="survey-finale-option-track"><span style="width:${distribution.percent}%"></span></div>
    `;
    surveyFinaleDistribution.appendChild(row);
  });

  surveyFinaleDots.innerHTML = questions.map((_, index) =>
    `<span class="${index === surveyFinaleIndex ? 'active' : ''}"></span>`
  ).join('');
  surveyFinalePrev.disabled = surveyFinaleIndex === 0;
  surveyFinaleNext.disabled = surveyFinaleIndex === questions.length - 1;
}

function renderCorrectResponders(participants) {
  correctResponders.innerHTML = '';
  if (participants.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'responders-empty';
    empty.textContent = 'No correct answers this round';
    correctResponders.appendChild(empty);
    return;
  }

  const visibleParticipants = participants.slice(0, 5);
  visibleParticipants.forEach(participant => {
    const chip = document.createElement('span');
    chip.className = 'responder-chip';
    if (participant.avatarId) {
      const image = document.createElement('img');
      image.src = sidekickAsset(participant.avatarId);
      image.alt = '';
      image.width = 34;
      image.height = 34;
      chip.appendChild(image);
    }
    const name = document.createElement('span');
    name.textContent = participant.name;
    chip.appendChild(name);
    correctResponders.appendChild(chip);
  });

  if (participants.length > visibleParticipants.length) {
    const more = document.createElement('span');
    more.className = 'responder-chip more';
    more.textContent = `+${participants.length - visibleParticipants.length} more`;
    correctResponders.appendChild(more);
  }
}

function startHighlightRotation(highlights) {
  clearInterval(highlightInterval);
  const items = highlights.length > 0 ? highlights : [{
    type: 'steady',
    icon: 'check-circle',
    eyebrow: 'Question complete',
    message: 'Ready for the next one'
  }];
  let index = 0;

  const showHighlight = () => {
    const highlight = items[index % items.length];
    const transitionClass = highlight.transition ? ` lead-${highlight.transition}` : '';
    momentCard.className = `result-insight-card moment-card ${highlight.type}${transitionClass}`;
    momentIconUse.setAttribute('href', iconHref(highlight.icon));
    momentEyebrow.textContent = highlight.eyebrow;
    momentMessage.textContent = highlight.message;

    const hasLeadChange = highlight.type === 'lead-change'
      && (highlight.incoming?.avatarId || highlight.outgoing?.avatarId);
    leadChangeScene.classList.toggle('hidden', !hasLeadChange);
    if (hasLeadChange) {
      leadOutgoingSidekick.classList.toggle('hidden', !highlight.outgoing?.avatarId);
      leadIncomingSidekick.classList.toggle('hidden', !highlight.incoming?.avatarId);
      if (highlight.outgoing?.avatarId) {
        leadOutgoingSidekick.src = sidekickAsset(highlight.outgoing.avatarId);
      }
      if (highlight.incoming?.avatarId) {
        leadIncomingSidekick.src = sidekickAsset(highlight.incoming.avatarId);
      }
    }

    momentCard.classList.remove('moment-enter');
    void momentCard.offsetWidth;
    momentCard.classList.add('moment-enter');
    index++;
  };

  showHighlight();
  if (items.length > 1) highlightInterval = setInterval(showHighlight, 3500);
}

function showFinale(data) {
  finaleData = data || { leaderboard: [], hardestQuestions: [] };
  hideAllSections();
  endedSection.classList.remove('hidden');
  populateFinale();
  replayPodium();
}

function populateFinale() {
  const leaderboard = finaleData.leaderboard || [];
  finaleSubtitle.textContent = leaderboard.length > 0
    ? `${leaderboard.length} ${leaderboard.length === 1 ? 'participant' : 'participants'} completed the mash`
    : 'Quiz complete';

  podiumStage.querySelectorAll('.podium-place').forEach(place => {
    const rank = Number(place.dataset.rank);
    const participant = leaderboard[rank - 1];
    place.classList.toggle('absent', !participant);
    const avatar = place.querySelector('[data-podium-avatar]');
    avatar.classList.toggle('hidden', !participant?.avatarId);
    if (participant?.avatarId) avatar.src = sidekickAsset(participant.avatarId, 256);
    place.querySelector('[data-podium-name]').textContent = participant?.name || '';
    place.querySelector('[data-podium-score]').textContent = participant
      ? `${participant.correctCount} correct · ${participant.score} pts`
      : '';
  });

  runnersUp.innerHTML = '';
  leaderboard.slice(3, 5).forEach(participant => {
    const card = document.createElement('article');
    card.className = 'runner-up-card';
    card.innerHTML = `
      <span class="runner-rank">${participant.rank}</span>
      ${participant.avatarId ? `<img class="runner-sidekick" src="${sidekickAsset(participant.avatarId)}" alt="" width="52" height="52">` : ''}
      <div>
        <strong></strong>
        <span>${participant.correctCount} correct · ${participant.score} pts</span>
      </div>
    `;
    card.querySelector('strong').textContent = participant.name;
    runnersUp.appendChild(card);
  });

  renderHardestQuestions(finaleData.hardestQuestions || []);
}

function replayPodium() {
  clearFinaleTimeouts();
  podiumScene.classList.remove('hidden');
  hardestScene.classList.add('hidden');
  finaleProgress.textContent = 'Podium';
  setFinaleNextButton('Insights');
  runnersUp.classList.remove('revealed');
  confettiField.classList.remove('active');

  podiumStage.querySelectorAll('.podium-place').forEach(place => {
    place.classList.remove('revealed');
  });

  scheduleFinale(() => revealRank(3), 700);
  scheduleFinale(() => revealRank(2), 1700);
  scheduleFinale(() => {
    revealRank(1);
    confettiField.classList.add('active');
  }, 2900);
  scheduleFinale(() => runnersUp.classList.add('revealed'), 4200);

  if ((finaleData.hardestQuestions || []).length > 0) {
    scheduleFinale(showHardestScene, 8500);
  }
}

function revealRank(rank) {
  const place = podiumStage.querySelector(`[data-rank="${rank}"]`);
  if (place && !place.classList.contains('absent')) {
    place.classList.add('revealed');
  }
}

function showHardestScene() {
  clearFinaleTimeouts();
  podiumScene.classList.add('hidden');
  hardestScene.classList.remove('hidden');
  finaleProgress.textContent = 'Class insights';
  setFinaleNextButton('Podium');
}

function renderHardestQuestions(questions) {
  hardestQuestions.innerHTML = '';
  questions.forEach((question, index) => {
    const card = document.createElement('article');
    card.className = 'hard-question-card';
    const commonWrong = question.commonWrongAnswer
      ? `<div class="common-wrong"><span>Most common miss</span>${markdown.inline(question.commonWrongAnswer)}</div>`
      : '<div class="common-wrong"><span>Most common miss</span>No single wrong answer</div>';

    card.innerHTML = `
      <div class="hard-question-rank">
        <svg aria-hidden="true"><use href="/assets/icons.svg#target-alert"></use></svg>
        <span>${index + 1}</span>
      </div>
      <div class="hard-question-copy">
        <div class="hard-question-label">Question ${question.index + 1}</div>
        <h3>${markdown.block(question.text)}</h3>
        ${commonWrong}
      </div>
      <div class="difficulty-ring" style="--difficulty: ${question.correctPercent}">
        <strong>${question.correctPercent}%</strong>
        <span>correct</span>
      </div>
    `;
    hardestQuestions.appendChild(card);
  });
}

function setFinaleNextButton(label) {
  finaleNextBtn.innerHTML = `
    ${label}
    <svg aria-hidden="true"><use href="/assets/icons.svg#chevron-right"></use></svg>
  `;
}

function createConfetti() {
  for (let index = 0; index < 42; index++) {
    const piece = document.createElement('span');
    piece.style.setProperty('--x', `${(index * 37) % 100}%`);
    piece.style.setProperty('--delay', `${(index % 9) * 0.08}s`);
    piece.style.setProperty('--fall', `${2.4 + (index % 6) * 0.22}s`);
    piece.style.setProperty('--spin', `${180 + (index % 5) * 90}deg`);
    piece.dataset.color = String((index % 5) + 1);
    confettiField.appendChild(piece);
  }
}

function scheduleFinale(callback, delay) {
  finaleTimeouts.push(setTimeout(callback, delay));
}

function clearFinaleTimeouts() {
  finaleTimeouts.forEach(timeout => clearTimeout(timeout));
  finaleTimeouts = [];
}

function clearPresenterTimers() {
  clearInterval(timerInterval);
  clearInterval(highlightInterval);
  clearFinaleTimeouts();
  clearInterval(presenterNextInterval);
  presenterNextInterval = null;
  clearInterval(presenterSectionTimer);
  presenterSectionTimer = null;
}

function hideAllAnsweredBanner() {
  allAnsweredBanner.classList.add('hidden');
  presenterTimerRing.classList.remove('hidden');
}

function showAllAnsweredBanner() {
  clearInterval(timerInterval);
  presenterTimerRing.classList.add('hidden');
  allAnsweredBanner.classList.remove('hidden');
}

function stopPresenterNextCountdown() {
  clearInterval(presenterNextInterval);
  presenterNextInterval = null;
  presenterNextCountdown.classList.add('hidden');
  presenterNextCountdown.textContent = '';
  surveyNextCountdown.classList.add('hidden');
  surveyNextCountdown.textContent = '';
}

function startPresenterNextCountdown(nextInMs) {
  stopPresenterNextCountdown();
  if (!nextInMs || nextInMs <= 0) return;

  const target = currentSessionMode === 'survey' ? surveyNextCountdown : presenterNextCountdown;
  let remaining = Math.ceil(nextInMs / 1000);
  target.textContent = `Next question in ${remaining}…`;
  target.classList.remove('hidden');

  presenterNextInterval = setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      stopPresenterNextCountdown();
      return;
    }
    target.textContent = `Next question in ${remaining}…`;
  }, 1000);
}

function stopPresenterSectionCountdown() {
  if (presenterSectionTimer) {
    clearInterval(presenterSectionTimer);
    presenterSectionTimer = null;
  }
  presenterSectionCountdown.classList.add('hidden');
}

function startPresenterSectionCountdown(nextInMs) {
  stopPresenterSectionCountdown();
  if (!nextInMs || nextInMs <= 0) return;

  let remaining = Math.ceil(nextInMs / 1000);
  presenterSectionCountdown.textContent = `Starting in ${remaining}…`;
  presenterSectionCountdown.classList.remove('hidden');

  presenterSectionTimer = setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      clearInterval(presenterSectionTimer);
      presenterSectionTimer = null;
      presenterSectionCountdown.textContent = 'Here we go…';
      return;
    }
    presenterSectionCountdown.textContent = `Starting in ${remaining}…`;
  }, 1000);
}

function hideAllSections() {
  if (presenterSectionExitTimer) {
    clearTimeout(presenterSectionExitTimer);
    presenterSectionExitTimer = null;
  }
  sectionIntroSection.classList.remove('curtain-opening');
  sessionInputSection.classList.add('hidden');
  waitingSection.classList.add('hidden');
  sessionEndedSection.classList.add('hidden');
  getreadySection.classList.add('hidden');
  sectionIntroSection.classList.add('hidden');
  questionSection.classList.add('hidden');
  resultsSection.classList.add('hidden');
  endedSection.classList.add('hidden');
  surveyLockedSection.classList.add('hidden');
  surveyFinaleSection.classList.add('hidden');
}

function showSessionError(message) {
  sessionError.textContent = message;
  sessionError.classList.remove('hidden');
  setTimeout(() => sessionError.classList.add('hidden'), 5000);
}

finaleReplayBtn.addEventListener('click', replayPodium);
finaleNextBtn.addEventListener('click', () => {
  if (hardestScene.classList.contains('hidden')) {
    showHardestScene();
  } else {
    replayPodium();
  }
});

surveyFinalePrev.addEventListener('click', () => {
  if (surveyFinaleIndex <= 0) return;
  surveyFinaleIndex -= 1;
  renderSurveyFinaleQuestion();
});

surveyFinaleNext.addEventListener('click', () => {
  if (surveyFinaleIndex >= (finaleData?.questions?.length || 0) - 1) return;
  surveyFinaleIndex += 1;
  renderSurveyFinaleQuestion();
});

document.addEventListener('keydown', event => {
  if (!surveyFinaleSection.classList.contains('hidden')) {
    if (event.key === 'ArrowLeft') surveyFinalePrev.click();
    if (event.key === 'ArrowRight' || event.key === ' ') {
      event.preventDefault();
      surveyFinaleNext.click();
    }
    return;
  }
  if (endedSection.classList.contains('hidden')) return;
  if (event.key.toLowerCase() === 'r') replayPodium();
  if (event.key === 'ArrowRight' || event.key === ' ') {
    event.preventDefault();
    if (hardestScene.classList.contains('hidden')) showHardestScene();
    else replayPodium();
  }
});

init();
