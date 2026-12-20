// Pure decision logic for hands-free quiz flow.
// No timers, no sockets, no database — server.js owns all of that.

const DEFAULT_PAUSE_SECONDS = 8;
const MIN_PAUSE_SECONDS = 3;
const MAX_PAUSE_SECONDS = 30;
const EXPLANATION_BONUS_SECONDS = 5;
const ALL_ANSWERED_BEAT_MS = 2000;
const SECTION_HOLD_MS = 5000;

// Clamps host-supplied pause values and rejects anything non-numeric.
function normalizePauseSeconds(value) {
  if (value === undefined || value === null) return DEFAULT_PAUSE_SECONDS;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return DEFAULT_PAUSE_SECONDS;

  const rounded = Math.round(parsed);
  if (rounded < MIN_PAUSE_SECONDS) return MIN_PAUSE_SECONDS;
  if (rounded > MAX_PAUSE_SECONDS) return MAX_PAUSE_SECONDS;
  return rounded;
}

// A participant is present while a socket is attached. server.js clears
// socketId on disconnect, so a closed tab drops out of the wait; without this,
// one departed student would force every question in a large room to run the
// full timer, since somebody always leaves.
function isPresent(participant) {
  return Boolean(participant?.socketId);
}

// A room with nobody present never counts: there is nothing to wait for, and
// returning true would close every question instantly.
function everyoneAnswered(session, questionId) {
  const present = Object.values(session?.participants || {}).filter(isPresent);
  if (present.length === 0) return false;
  return present.every(p => p?.answers?.[questionId] !== undefined);
}

function isEngaged(session) {
  return session?.quizState?.autopilot === true && session.quizState.isRunning === true;
}

function shouldCloseEarly(session, questionId) {
  if (!isEngaged(session)) return false;
  if (session.quizState.showingResults) return false;
  return everyoneAnswered(session, questionId);
}

function pauseMs(session) {
  return normalizePauseSeconds(session?.quizState?.autopilotPauseSeconds) * 1000;
}

// Returns the single action autopilot should schedule from the current state,
// or null when it should stay out of the way.
function nextAutopilotStep(session, questionId, options = {}) {
  if (!isEngaged(session)) return null;

  // A section step has no answers and no results, so it only ever advances.
  if (options.onSection) {
    return { action: 'advance', delayMs: SECTION_HOLD_MS };
  }

  // Sitting on results: advance after the configured pause (+ bonus when an
  // explanation is shown, capped at MAX_PAUSE_SECONDS).
  if (session.quizState.showingResults) {
    const baseSeconds = normalizePauseSeconds(session?.quizState?.autopilotPauseSeconds);
    const totalSeconds = options.hasExplanation
      ? Math.min(MAX_PAUSE_SECONDS, baseSeconds + EXPLANATION_BONUS_SECONDS)
      : baseSeconds;
    return { action: 'advance', delayMs: totalSeconds * 1000 };
  }

  // Freshly started before the first question: advance without explanation bonus.
  if (session.quizState.currentStepIndex < 0) {
    return { action: 'advance', delayMs: pauseMs(session) };
  }

  // Mid-question: close early only once the whole room is in.
  if (questionId !== undefined && shouldCloseEarly(session, questionId)) {
    return { action: 'close', delayMs: ALL_ANSWERED_BEAT_MS };
  }

  return null;
}

module.exports = {
  DEFAULT_PAUSE_SECONDS,
  MIN_PAUSE_SECONDS,
  MAX_PAUSE_SECONDS,
  EXPLANATION_BONUS_SECONDS,
  ALL_ANSWERED_BEAT_MS,
  SECTION_HOLD_MS,
  normalizePauseSeconds,
  isPresent,
  everyoneAnswered,
  shouldCloseEarly,
  nextAutopilotStep
};
