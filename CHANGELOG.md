# Changelog

All notable changes to Markdown Mash are documented here.

## [Unreleased]

### Changed

- On phones, the live room's buttons (Start quiz, Next question, End question and the rest) stay in a bar at the bottom of the screen. Once the quiz starts, the question comes first, with the join code and participants below it.
- On phones, **Preview questions** and the button that opens the room stay in the same bar in the quiz and survey editor, instead of far below the Markdown. A launch that fails shows its reason on screen.

- The projector's lobby gives the room's QR code much more of the screen, and its line under the title now speaks to the people joining: "Join in with your phone or laptop. We start when everyone is in."

### Fixed

- On small laptops and tablets, the live room's buttons (Start quiz, Next question, End session and the rest) stay inside their card. When they do not fit beside the switches, they take the next line.
- On phones, the icons in the host's top bar (Home, Analytics, Settings, Logout) have names that screen readers say. In a guest trial the last one is "Leave trial", in its tooltip too.
- The host's page says "1 question" for a room with one question.
- The room's QR code is dark on white, on the projector and on the host's page. It was violet on near-black, which some scanners refuse.
- On the projector, questions with code, a table, a picture or a case study keep their answers on screen. The timer moves to the top bar, long code and tall pictures are sized to fit, and short questions look as before.
- On phones, the quiz editor no longer has a large empty space above **Starter templates**.
- Session PDF report: questions in the results table take up to three lines when the page has room, and show their code, so questions that open with the same words can be told apart. Long section names and wrong answers wrap too.
- Session PDF report: the title no longer sits against the date row, the pass mark line no longer covers a participant count, and the fullest reports no longer clip the header or touch the footer in the preview.
- Results CSV: answer times are written as `2026-12-15 12:47:27` under **Answered At (UTC)** (previously **Answered At**), so spreadsheets read and sort them as dates.

## [1.11.1] - 2026-12-04

### Fixed

- Session PDF exports keep footers with their report content on Letter and A4. The print layout prevents extra blank sheets in Safari and footer-only sheets in Chrome, with or without the question appendix.

## [1.11.0] - 2026-12-01

### Added

- Finished quiz sessions can be exported as a two-page PDF report from Analytics. Hosts set a title, optional subtitle, prepared by and facilitator notes, choose whether participant names are shown in full, for the top three only or hidden, and whether to print the generated date. Page one summarises participants, average and median score, pass rate, completion and answer time, with a score distribution, correct answers per question by difficulty, takeaways and the top three. Page two shows results by section, a question table with the most-picked wrong answer, and the top ten ranking.
- The PDF export can optionally include the questions. When this is selected, extra pages after the summary list every question's full text in quiz order, grouped by section, with code, tables and images kept and no answer options.

### Changed

- The default guest trial is now **Movie Night**, a three-question demo that introduces one question style at a time: an intro section, a plain-answer question, a photo question and a question with two short shared panels.

### Notes

- The PDF is created with the browser's print dialog (choose "Save as PDF") and fits A4 or Letter paper. Quizzes with more than twelve questions show the twelve hardest; the CSV export still holds every question.
- No database migration, new dependency or build step is required.

## [1.10.1] - 2026-10-31

### Changed

- The default guest trial is now **Operation: Snack Rescue**, a five-question space adventure with shared clues, a Mermaid route map, a robot tracker table, a section curtain and an ungraded bonus. Four graded questions share 100 points.

### Fixed

- Guest Studio headings, instructions and launch copy remain specific to the trial instead of being overwritten by signed-in Studio copy.

### Notes

- No database migration, new dependency or build step is required.

## [1.10.0] - 2026-10-30

### Added

- Participants now see the room’s top-three podium above their personal quiz results, with scores, Sidekicks and a highlight for their own place. The podium is restored when they rejoin a completed quiz and honours the host’s Sidekicks setting.

### Changed

- Analytics session history, question breakdowns and participant rankings use labeled cards on smaller screens, with accessible session actions and wrapping text. Desktop views retain their tables.

### Fixed

- Wide analytics tables retain horizontal scrolling inside their cards.

### Notes

- No database migration, new dependency or build step is required.

## [1.9.0] - 2026-10-30

### Added

- Fenced `mermaid` diagrams in quiz and survey question bodies and shared case-study panels across Studio preview, host, participant and presenter views. Diagrams fit the screen, support enlargement and actual-size scrolling, use accessible descriptions, and retain their source when rendering is unavailable.
- Quiz and survey field-trip starters demonstrating shared photo and table panels, available in the Studio galleries and `templates/`.

### Fixed

- Owned session history now uses pagination and applies search, group, type and status filters across the complete history. Stale requests cannot replace newer results.

### Security

- Diagrams are generated locally in an isolated sandbox, sanitized and displayed as images. Fixed configuration rejects author overrides, HTML labels, interactive links, external images and icons. Each block is limited to 12,000 characters and 100 connections or events; sequence controls and notes, and tree/railroad structural items, count toward the budget.
- Updated DOMPurify, Express and compatible transitive runtime dependencies to resolve dependency audit findings.

### Notes

- Uses pinned Mermaid Tiny 11.16.1; mindmaps, architecture diagrams and KaTeX are unavailable.
- No database migration or build step is required.

## [1.8.0] - 2026-10-30

### Added

- Reusable case-study panels for quizzes and surveys: define a scenario with text, tables, code, or images and link it to several questions. Participants browse references independently while the host controls the question; preview, host, and presenter share the controls.
- Question images from HTTPS URLs now display across the studio preview, participant, and presenter views. Click or tap an image to enlarge it, inspect its actual size, and close it with Escape or the Close image button. Unavailable images show their alt text in a readable fallback.

### Changed

- Markdown tables now have shared styling, column alignment, and a keyboard-accessible horizontal scroll area for smaller screens.

### Fixed

- Fenced code no longer interprets heading-like text, answer lists, or metadata as quiz/survey structure. Server and preview now share one parser.
- Reconnecting to an open question restores the submitted answer and keeps its answer buttons locked.

## [1.7.0] - 2026-09-21

### Added

- **My library.** A per-host shelf of saved quizzes and surveys. Add a Mash by pasting Markdown and naming it, host it later from the library, or pick it from **From my library** inside the studio. **Save to library** keeps the current studio draft and offers to update the saved Mash it was loaded from. Saved Mashes are private to the account and independent of session history.

### Notes

- Database migration required: `supabase/migrations/20260921180000_add_saved_mashes.sql` (self-hosted deployments create the table automatically on boot).

## [1.6.2] - 2026-09-21

### Fixed

- Survey question close no longer waits on the database. Anonymous responses are written in a single statement after the results have been sent, so a 150-person room closes in milliseconds rather than seconds, and Autopilot can no longer start the next question before the previous close has reached participants.
- The quiz finale and session end write every participant's final score in one statement instead of one round trip per participant. In a 150-person room over a cross-region database hop the finale previously took several seconds to reach the host.

### Changed

- Autopilot's early close waits only on participants who are still connected. A closed tab no longer forces every remaining question to run its full timer, and a departure that leaves everyone else answered closes the question.

### Notes

- No database migration is required.

## [1.6.1] - 2026-08-08

### Fixed

- Quiz leaderboards and survey response breakdowns render again in session analytics. The stored results were intact; an unbound pair of detail-view elements had stopped the shared renderer before it could populate either report.
- Analytics renderer failures now return to the session list with a clear message instead of leaving a silent blank report.

### Changed

- Confirmation dialogs now use a cohesive inset layout with clearer hierarchy, contextual icons, safer action spacing, and a phone-specific stacked action layout.
- Quiz and survey previews now reuse the live participant question, timer, option, and section-card design, with dedicated desktop and phone views.
- Participant section cards are substantially larger and more presentation-led while remaining centered and overflow-safe on phones.
- Quiz and survey Markdown drafts are kept separate when switching studios. A completed or cancelled session clears its draft, and both studios provide an explicit Clear action with confirmation.

### Notes

- No database migration is required for v1.6.1.

## [1.6.0] - 2026-08-08

### Added

- A collection-first survey flow: participants receive a neutral response acknowledgement between questions, while distributions stay hidden until the survey is complete.
- A dedicated presenter finale with overall response rate, most-popular choice (including ties), full option distributions, and previous/next navigation across every survey question.
- Survey-aware host results and analytics summaries with session-type badges, quiz/survey filtering, response totals, and response rates.
- Pure, dependency-free modules for anonymous survey summaries and Base64 Markdown transport, plus survey preview-drift and client-contract regression coverage.

### Changed

- Survey participant and presenter screens no longer reuse quiz result, score, difficulty, ranking, or podium UI.
- Platform average score now uses quiz sessions only; surveys report participation signals separately.
- Section curtains use a layered stage treatment and animate open into the next question, with reduced-motion support.
- Logout, cancellation, session ending, recovery, kicking, template replacement, and deletion use one accessible styled dialog with focus trapping, Escape handling, and action-specific copy.
- Quiz Markdown is Base64-encoded in the host request to avoid false-positive hosting WAF rules on technical content such as shell commands, while the server retains backward compatibility for older clients.

### Fixed

- Survey question close no longer reaches quiz-only `correctIndices` handling in the host studio.
- Survey finales and analytics no longer render empty quiz scores, participant rankings, or blank reports.
- Trial rooms can be cancelled before starting, and cancellation errors no longer reset the host UI as if the request succeeded.
- Participant refresh and presenter/admin reconnect restore the correct survey pause or finale state.

### Notes

- No database migration is required for v1.6.0.
- Guest trial remains quiz-only in the product; custom survey trial payloads are accepted only when the local runtime-verification flag is enabled.

## [1.5.0] - 2026-08-08

### Added

- **Survey sessions** as a separate session type from quizzes. Host Home includes **Host a survey** with its own studio and Markdown format (plain `- Option` lists; checkbox marks ignored).
- Session-level anonymity: answers are held in memory until the question ends, then written as a shuffled batch with `participant_id` and `is_correct` null. Live `answer_received` events carry counts only — never names or ids.
- Survey results and analytics show **option distributions**, not scores, difficulty, or leaderboards. CSV export is aggregated (no participant column).
- Survey starter templates: food, movies, and sports under `templates/survey-*.md`, loaded by the studio like quiz starters.
- Example Mashes gallery in `templates/` (from the post-v1.4.0 gallery work): quiz starters plus the classroom-modules showcase, served at `/templates` so GitHub and the product stay in sync.
- `survey-structure.js` pure parser and `sessions.session_type` column (`quiz` | `survey`, default `quiz`).

### Notes

- Guest trial remains quiz-only.
- Sections and Autopilot work in survey sessions the same way as in quizzes.
- Migration: `20260808120000_add_session_type.sql` (also applied via startup self-host migrations when the column is missing).

## [1.4.0] - 2026-08-07

### Added

- **Sections** via `# Section: Name`, with an optional `>` subtitle. Each section is announced by a curtain screen on the participant device, the presenter, and the host studio before its questions begin.
- **Ungraded questions** via `::type=ungraded` (or as a section default under a section heading). Correctness is still captured and celebrated, but these questions award no points and never touch streaks.
- Section hold under Autopilot: a fixed five-second curtain, then automatic advance into the section's first question.
- Host studio preview for section cards and ungraded badges, plus starter-template examples of the new syntax.
- `quiz-structure.js`, a pure parser module that returns parallel `questions[]` and `steps[]` views, with a dedicated suite and a browser-preview drift guard.

### Changed

- The live flow walks a `steps[]` array that interleaves sections and questions. `answers.question_index` remains the dense index into `questions[]` for analytics compatibility.
- Total score is divided among **graded** questions only. Visible "Question X of N" counters, scores, and pass/fail use graded counts.
- Analytics and CSV export keep ungraded rows in the raw data while excluding them from scored totals, streak math, and the hardest-questions recap. CSV includes a `Question Type` column.
- New sessions store `total_questions` as the graded count so average-score denominators match what the room saw.
- Reconnect and resume restore a mid-curtain section with the true remaining Autopilot hold time.

### Security

- Every admin, including the deployment master, is scoped to their own sessions for history, analytics, and export. Live-room emergency control by the master is retained on purpose.
- Migration `20260807143000_backfill_legacy_session_owner.sql` assigns pre-multi-admin sessions (`owner_id IS NULL`) to the master account.

### Notes

- Legacy quizzes without sections or `::type=` parse and run as before.
- An all-ungraded quiz completes with a score of 0 and no pass/fail verdict.
- The host studio preview parser remains a browser-side copy of the server parser for this release; a drift test keeps them aligned.

## [1.3.1] - 2026-08-06

### Added

- **Autopilot**, an optional hands-free flow for the whole quiz. Once the host starts the quiz, the first question appears on its own, each question closes two seconds after the last participant answers, and the next question follows after a pause the host chooses (3-30 seconds, default 8).
- "Everyone's in!" and "Next question in 5…" cues on both the participant device and the presenter screen, so a question ending before its timer reads as intentional rather than as a glitch.
- An Autopilot toggle and pause control in the host studio, with a live countdown on the Next question button.
- Autopilot state and the true remaining countdown are restored when a host reloads or reconnects mid-pause.
- `autopilot.js`, a dependency-free decision module, with a dedicated regression suite.

### Changed

- Manual control stays available at all times while Autopilot is engaged; End question and Next question pre-empt any pending timer, and switching Autopilot off cancels it.
- Advancing to the next question is now handled by a shared routine used by both the host action and the Autopilot timer.

### Notes

- Autopilot is off by default, and quizzes run exactly as before when it is never enabled.
- If a participant leaves without answering, questions run their full clock instead of closing early. Automatic advancing continues, so the quiz still completes unattended.

## [1.3.0] - 2026-08-03

### Added

- Optional hosted-account identity with verified email sign-in.
- Self-service registration and transactional verification email through Resend.
- Stripe Checkout, annual subscriptions, webhook synchronization, Customer Portal access, and promotion-code support.
- Master-created invitations and permanent or date-limited complimentary access.
- Hosted guardrails for 50 participants and one open room per account, with an unrestricted deployment master.
- Twenty Sidekick avatars with participant assignment, one-time shuffle, live-room integration, and finale podium artwork.
- Friendly lead-change animations: swoop, high-five, spring swap, and rocket pass.
- A signed-in Host Home with direct access to the studio, analytics, and account settings.
- Six editable starter templates covering math, Python, data science, Marvel, music, and history.
- Public Terms of Service, Privacy Policy, Refund Policy, and support links.
- Dedicated regression coverage for hosted identity, billing, email, Sidekicks, guardrails, legal pages, and cross-account Settings privacy.

### Changed

- Updated customer-facing language from “Instructor” to “Host” and “Course” to “Mash group” where appropriate.
- Added a friendly empty state for new-host analytics.
- Adopted Apache License 2.0 for source code and CC BY 4.0 for the Sidekick artwork.

### Security

- Hosted authorization is checked for authenticated HTTP and Socket.IO operations.
- Stripe webhook signatures are verified against the raw request body and processed idempotently.
- Switching accounts in the same browser now closes Settings, clears master-only host records, resets the selected panel, and recalculates permitted tabs.

## [1.2.3] - 2026-07-30

### Added

- Projector-ready presenter lobby with an always-visible QR code and join destination.
- Responsive presenter layouts and live participant-count celebrations.

### Changed

- Unified the presenter display with the Markdown Mash product visual system.
- Replaced the unsecured presenter code form with signed room access launched from the host studio.
