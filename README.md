# Markdown Mash

![Markdown Mash Time](images/Markdown%20Mash%20Time.png)

![Version](https://img.shields.io/github/v/release/tatwan/MarkdownMash?include_prereleases&style=flat-square)
![Node.js](https://img.shields.io/badge/Node.js-18+-success?logo=nodedotjs&style=flat-square)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Ready-336791?logo=postgresql&style=flat-square)
![Socket.IO](https://img.shields.io/badge/Socket.IO-Real--time-black?logo=socketdotio&style=flat-square)
![License](https://img.shields.io/badge/License-Apache%202.0-blue?style=flat-square)

A lightweight, real-time quiz and survey application for classrooms and events. Host interactive quizzes with live scoring or anonymous surveys with shared summaries — no participant accounts required.

**Release history:** what changed in each version lives in [`CHANGELOG.md`](CHANGELOG.md) and on [GitHub Releases](https://github.com/tatwan/MarkdownMash/releases).

## Features

- **Real-time Synchronization** - Questions, timers, and results sync instantly via WebSockets.
- **Markdown-based Quizzes** - Write and upload questions in a simple, portable Markdown format.
- **Sections** - Group questions into named modules with a curtain announcement before each module begins.
- **Ungraded / Just-for-fun questions** - Capture correctness without awarding points or changing streaks.
- **Survey sessions** - Anonymous opinion rooms with distribution-only results (separate from scored quizzes).
- **Comprehensive Scoring & Leaderboards** - Captures both correctness and speed. Automatically ranks winners, utilizing response times as tie-breakers.
- **Live Momentum Highlights** - Celebrates correct responders, fastest answers, winning streaks, and participants moving up the ranking after each question.
- **Animated Classroom Finale** - Reveals third, second, and first place on a projector-ready podium, followed by fourth/fifth place and the hardest questions.
- **Post-Quiz Analytics & Dashboard** - Dive deep into session data, review question difficulty (automatically identifying the hardest questions), and analyze participant performance.
- **Readable Response Boards** - Full answer text, response counts, and percentages remain visible without clipped chart labels.
- **Presenter Mode** - A dedicated, projector-safe display with a modern room lobby, live questions, momentum highlights, results, and an animated finale.
- **Premium, Mobile-Optimized UI** - Gradient backgrounds, circular timers, smooth animations, and a smart mobile interface for participants.
- **Multi-session Support** - Host multiple concurrent quiz sessions seamlessly with unique Kahoot-style 6-character codes.
- **Rich Markdown & Code Highlighting** - Format questions and answers with bold, italics, lists, and syntax-highlighted code blocks (`highlight.js`).
- **Inline Quiz Previews** - Test and preview your markdown formatting directly in the Admin Dashboard with a built-in mobile simulator.
- **Temporary Try It Out Mode** - A server-owned sample quiz lets visitors experience hosting, joining, live results, and the finale without an account. Trial rooms expire automatically and are never stored in PostgreSQL.
- **Course Metadata & Grouping** - Assign course tags to sessions to easily organize and filter your Analytics dashboard.
- **Test/Dry Runs** - Flag sessions as test runs to exclude them from your primary analytics, or permanently delete unwanted sessions.
- **Exportable Data** - Export full session results and analytics to CSV for external grading or record-keeping.
- **Shareable PDF Reports** - Turn a finished quiz session into a two-page report with headline numbers, charts, question difficulty and rankings, ready to send to people who were not in the room.
- **PostgreSQL Persistence** - Session histories, answers, and analytics survive server restarts. 
- **Frictionless Onboarding** - Zero setup for participants; students just enter their name and jump right in.
- **Self-hosted & Free-Tier Friendly** - Easily deployable to services like Render and Supabase for free.
- **Sticker Sidekicks & Lead-Change Animations** - Participants receive friendly avatars that follow them from the waiting room to the finale, and a new leader is celebrated with an animation between questions.
- **Optional Hosted Accounts** - Self-hosted deployments stay open and free to run. Operators can additionally enable invitation-only or self-service instructor accounts with Stripe billing; see Deployment.
- **Autopilot** - Hand off the flow entirely. Questions close as soon as everyone still connected has answered, results hold for a pause you choose, and the next question appears on its own. Toggle it on or off at any point; the manual controls keep working and simply pre-empt the timer.



## Screenshots

![image-20260729231715630](images/image-20260729231715630.png)

#### Presenter Screen

If needed to have a presenter view, there is one that you can share in class or remote setting 

![image-20260730124732857](images/image-20260730124732857.png)

![image-20260729231833097](images/image-20260729231833097.png)

![image-20260729231847314](images/image-20260729231847314.png)

#### Player Screen

![image-20260729231817132](images/image-20260729231817132.png)

Each player will have their own view 

![image-20260729231904889](images/image-20260729231904889.png)

![image-20260729231926007](images/image-20260729231926007.png)

A final score will be presented for each user 

![image-20260729231958412](images/image-20260729231958412.png)

![image-20260729232006220](images/image-20260729232006220.png)

![image-20260729232023418](images/image-20260729232023418.png)

#### Admin Screen (and Analytics)

![image-20260729231722369](images/image-20260729231722369.png)

#### Load questions 

![image-20260729231743718](images/image-20260729231743718.png)

#### Control the session and monitor progress

View progress, control flow (start, end early ..etc), and finally when done you can view summary 

![image-20260729231755155](images/image-20260729231755155.png)

#### Analytics detail 

![image-20260729232111905](images/image-20260729232111905.png)

![image-20260729232131647](images/image-20260729232131647.png)

## Tech Stack

- **Backend:** Node.js, Express, Socket.IO
- **Database:** PostgreSQL (Supabase)
- **Frontend:** Vanilla HTML/CSS/JavaScript
- **Charts:** Chart.js
- **Deployment:** Render.com + Supabase (free tiers compatible)

## Quick Start

### Prerequisites

- Node.js 18+
- PostgreSQL database (we recommend [Supabase](https://supabase.com) free tier)

### Installation

```bash
git clone https://github.com/yourusername/markdown-mash.git
cd markdown-mash
npm install
```

### Configuration

Create a `.env` file:

```env
DATABASE_URL=postgresql://user:password@host:port/your_db_name
ADMIN_PASSWORD=your_secure_password
JWT_SECRET=replace-with-a-long-random-value
GUEST_TRIAL_JWT_SECRET=replace-with-a-different-long-random-value
GUEST_TRIAL_ENABLED=true
```

**Admin Password Setup:** The `ADMIN_PASSWORD` in your `.env` file acts as a one-time bootstrap password. During your first login to the Admin Dashboard, the system will use this variable to permanently create your Master Admin account in the PostgreSQL database. **Note:** Changing the `.env` variable after your first login will not change your password.

Generate the two secrets independently:

```bash
openssl rand -hex 32
```

Guest trials are enabled when `GUEST_TRIAL_ENABLED` is `true`. By default they last 20 minutes, allow up to eight participants, live only in server memory, and disappear on expiration or server restart. Set the value to `false` to remove the public **Try It Out** entry point.

**Get your DATABASE_URL from Supabase:**
1. Create a free account at [supabase.com](https://supabase.com)
2. Create a new project
3. Open the project and select **Connect**
4. For a persistent Render web service, copy the **Session pooler** connection string (port 5432). This is compatible with IPv4 networks.
5. Replace `[YOUR-PASSWORD]` with your actual database password

> **💡 Alternative PostgreSQL Providers:**
> - **Neon**: [neon.tech](https://neon.tech) - Serverless Postgres with generous free tier
> - **Railway**: [railway.app](https://railway.app) - Simple deployment with built-in Postgres
> - **Self-hosted**: Any PostgreSQL 12+ instance

### Run

```bash
npm start
```

Open `http://localhost:3000` in your browser.

- **Admin Dashboard:** `http://localhost:3000/admin.html`
- **Guest Trial:** Open the Admin Dashboard and select **Try It Out**
- **Participant Join:** `http://localhost:3000/play.html`
- **Presenter View:** `http://localhost:3000/present.html`

For local development only, the application falls back to `admin123` if `ADMIN_PASSWORD` is omitted. Always set a strong value in a deployed environment.

## Quiz Format

Create quizzes in Markdown format. Ready-made examples live in [`templates/`](templates/) — including a full sections + ungraded showcase in [`templates/classroom-modules.md`](templates/classroom-modules.md).

````markdown
# Intro to Python
# Score 100

# Section: Basics
> Warm-up questions

## Q1: What does the following code print?
```python
def greet(name):
    print(f"Hello, {name}!")

greet("Alice")
```
- [ ] Hello, name!
- [x] Hello, Alice!
- [ ] Error
::time=30

## Q2: Which of the following are **mutable** data types in Python? (Select one)
- [ ] Tuple
- [x] List
- [ ] String
- [ ] Integer
::time=15

## Q3: Favorite snack while coding?
::type=ungraded
- [x] Fruit
- [ ] Chips
::time=10

# Section: Check for understanding

## Q4: Is the Earth flat?
> "The Earth is a sphere." - Science
- [ ] True
- [x] False
::time=10
````

### Format Rules

| Element | Syntax | Description |
|---------|--------|-------------|
| Quiz title | `# Title` | Single `#` at the start |
| Total score | `# Score 100` | Points distributed across **graded** questions (default: 100) |
| Section | `# Section: Name` | Starts a module; optional `>` line beneath becomes its subtitle |
| Question | `## Q1: Text` | The `Q1:` prefix is optional. Any unmatched lines below this will be appended as multi-line text (e.g., code blocks) |
| Wrong answer | `- [ ] Option` | Unchecked checkbox |
| Correct answer | `- [x] Option` | Checked checkbox |
| Time limit | `::time=20` | Seconds per question (default: 20) |
| Ungraded | `::type=ungraded` | Captures correctness but awards no points; under a section heading it becomes that section's default |

### Tables and images

Put Markdown tables and images in the question body, before the answer options:

```markdown
## Q1: Which service meets the latency requirement?

| Service | Latency | Monthly cost |
| --- | ---: | ---: |
| A | 10 ms | $80 |
| B | 50 ms | $30 |

![Architecture diagram](https://example.com/architecture.png)

- [x] A
- [ ] B
::time=60
```

Tables preserve column alignment and scroll horizontally when they are wider
than the screen. Images fit the screen; click or tap a question image to enlarge
it, then choose **Actual size** to inspect details. Keyboard users can focus an
image and press Enter or Space; Escape closes it. Images inside answer buttons
remain part of the answer rather than opening the viewer.

Use a direct, publicly accessible **HTTPS image URL**, with descriptive alt
text between the brackets. Images load directly from that host, which receives
the viewer's network request; Markdown Mash does not upload or store the image.
A missing or inaccessible image shows an unavailable message with its alt text.
The same formatting works in survey questions and the studio preview.

### Mermaid diagrams

Use a fenced `mermaid` block in a question body or a shared case-study panel:

````markdown
## Q1: Which table belongs in the middle?

```mermaid
flowchart TD
  accTitle: Star schema
  accDescr: Three dimensions connect to an unknown fact table.
  C[dim_customer] -->|customer_id| F["?"]
  P[dim_product] -->|product_id| F
  D[Date table] -->|order_date| F
```

- [x] fact_sales
- [ ] dim_product
````

Studio preview, host, participant and presenter views render the same diagram.
Diagrams fit the screen; tap or click to enlarge, then choose **Actual size** to
read small labels and scroll on a phone. **Diagram source** shows the original
text. Optional `accTitle` and `accDescr` provide an accessible image description.
Invalid or unsupported diagrams show a message and their source while the
question remains usable.

Rendering uses locally served Mermaid Tiny: flowcharts, sequence diagrams,
entity relationships and other included types are supported; mindmaps,
architecture diagrams and KaTeX are unavailable. Diagrams use fixed security
settings. Configuration frontmatter/init directives, HTML labels, interactive
links, external images and icons are unavailable. Each block is limited to
12,000 characters and 100 connections or events, checked before rendering.
Sequence notes, activations and control events count toward this budget too;
tree and railroad diagrams count structural items. Diagram text stays in the
current browser; rendering does not contact a third-party diagram service.

### Shared case-study panels

Define a named scenario once and link any related question with `::case=id`.
Each `:::panel` starts a separately browsable Markdown reference; `:::endcase`
closes the scenario. This works in quizzes and surveys.

`````markdown
# Service review
# Score 100

:::case services | Choosing a service
:::panel Scenario
A school needs a service with latency below 25 ms. Compare the evidence.

:::panel Measurements
| Service | Latency | Monthly cost |
| --- | ---: | ---: |
| A | 10 ms | $80 |
| B | 50 ms | $30 |

:::panel Code
```python
limit_ms = 25
print(latency_ms < limit_ms)
```

:::panel Architecture
![Service architecture](https://example.com/architecture.png)
:::endcase

## Q1: Which service meets the latency requirement?
::case=services
- [x] A
- [ ] B
::time=60

## Q2: Which service costs less?
::case=services
- [ ] A
- [x] B
::time=45
`````

The host advances the live question. Each participant browses the current
question's reference panels independently, including after submitting an answer.
Browsing leaves the timer running and the answer locked. The presenter, host,
and studio preview use the same panel controls. Use the panel buttons, Previous
panel / Next panel, or arrow keys (Home/End also work) when a panel tab has focus.
Your selected panel is remembered for the same case in that browser tab, where
browser storage is available, including after refresh.

Case ids start with a lowercase letter and contain lowercase letters, digits,
or hyphens. Ids must be unique. Put `::case=id` under **each** question that uses
that case; questions do not inherit it. Put definitions before a question heading
or after its complete body, options, and metadata; a definition ends any open
question. Definitions can precede or follow the questions that reference them.
Each case needs at least one named, nonempty panel and an
explicit `:::endcase`; cases cannot nest. Preview and upload report invalid
blocks or unknown ids.

Only the current question's linked case is sent to participants and the
presenter. All panels in that case are available together: keep future
questions and solutions out of reference panels. Panels add no questions,
section curtains, points, or timer resets. Headings and lists inside panels
are reference content. Inside fenced code blocks (backticks or tildes), quiz
headings, options, metadata, and case directives are literal code in both
question bodies and panels.

### Scoring

- Set total points with `# Score X` (e.g., `# Score 1000`)
- Points are divided equally among **graded** questions only
- Ungraded questions never change score, `correctCount`, or streaks
- Participants see their score after each graded question
- At the end: **Pass** (70%+) or motivating message to study more (skipped when a quiz has no graded questions)

### Starter templates

| Template | Path | What it shows |
|---|---|---|
| Quick Math | [`templates/math.md`](templates/math.md) | Classic graded Mash |
| Python Basics | [`templates/python.md`](templates/python.md) | Sections + ungraded opinion question |
| Data Science | [`templates/data-science.md`](templates/data-science.md) | Classic graded Mash |
| Marvel | [`templates/marvel.md`](templates/marvel.md) | Classic graded Mash |
| Music & Lyrics | [`templates/music.md`](templates/music.md) | Classic graded Mash |
| History Highlights | [`templates/history.md`](templates/history.md) | Bonus section with ungraded question |
| Classroom Modules | [`templates/classroom-modules.md`](templates/classroom-modules.md) | Full showcase: two sections, mixed graded/ungraded |
| Mountain Field Trip | [`templates/quiz-field-trip.md`](templates/quiz-field-trip.md) | Quiz with a shared photograph and route table |
| Mountain Field Trip Pulse | [`templates/survey-field-trip.md`](templates/survey-field-trip.md) | Survey with shared photograph and route table |

Open any file in the host studio, or choose **Starter templates** after **Host a Mash** — the cards fetch from `/templates/…` on your deployment.

### My library

Signed-in hosts have a **My library** shelf on Host home. Add a quiz or a
survey by pasting its Markdown and naming it, then host it later with one
click or pick it from **From my library** inside the studio. **Save to
library** in the studio keeps the draft you are working on, and offers to
update the saved Mash it was loaded from. Saved Mashes are private to the
account that created them and are unrelated to session history.

## Survey Format

Choose **Host a survey** on Host Home. Survey options may use plain Markdown lists; checkbox marks are also accepted but never represent correctness. `# Score` and `::type` are ignored.

```markdown
# Classroom pulse

# Section: Check-in
> A quick anonymous read of the room.

## Q1: How is the pace?
- Too slow
- Just right
- Too fast
::time=20

## Q2: What should we revisit?
- Dictionaries
- Loops
- Functions
::time=30
```

Responses are stored without a participant identity. During collection, the room sees response counts only; after the final question, the presenter and host can review the aggregate summary one question at a time.

## Hosting a Quiz

1. **Load the quiz**
   - Go to Admin Dashboard
   - Paste your Markdown quiz
   - Click "Load Quiz"

2. **Share the link**
   - Give participants the `/play.html` URL
   - They enter their name to join

3. **Screen sharing (optional)**
   - Select **Open presenter** from the instructor studio
   - Share this window with participants for a beautiful full-screen display
   - Participants can still use their own devices to answer
   - Presenter links contain a temporary signed capability; do not replace the link with a manually typed room code

4. **Run the quiz**
   - Click "Start Quiz"
   - Click "Next Question" to advance
   - Use "End Question Early" if everyone answered
   - Or switch on **Autopilot** to run the whole quiz hands-free
   - Participants and presenter view show results after each question

5. **Final results**
   - Keep the presenter view open for the animated podium and hardest-question recap
   - Click "Show Final Results" to inspect the instructor ranking table
   - Participants see their individual scores and pass/fail status

## Deployment

### Database Setup (Required)

This app requires a PostgreSQL database. Choose one of these options:

#### Option 1: Supabase (Recommended - Free Tier)

1. Create account at [supabase.com](https://supabase.com)
2. Create new project (choose region closest to your users)
3. Select **Connect** in the project dashboard
4. Copy the **Session pooler** connection string (port 5432) for a persistent Render web service
5. Note your database password

Supabase plan limits change over time, so review the current [Supabase pricing](https://supabase.com/pricing) before deploying.

> Markdown Mash connects directly to PostgreSQL. It does not require a Supabase anon key, service-role key, or Supabase Auth. Keep the application tables out of the public Data API unless you intentionally configure API access and Row Level Security.

For the smallest public attack surface, disable the Supabase Data API for this project. If the project shares its Data API with another application, place Markdown Mash tables in an unexposed schema or revoke `anon` and `authenticated` privileges and enable appropriate RLS. Supabase treats table grants and RLS as separate layers; configure both for every intentionally exposed object. See [Securing your Supabase API](https://supabase.com/docs/guides/api/securing-your-api).

#### Option 2: Neon (Serverless Postgres)

1. Create account at [neon.tech](https://neon.tech)
2. Create new project
3. Copy the connection string from dashboard

Review the current [Neon pricing](https://neon.com/pricing) for plan limits.

#### Option 3: Railway (Integrated Platform)

1. Create account at [railway.app](https://railway.app)
2. Create new Postgres database
3. Copy the connection URL

Review the current [Railway pricing](https://railway.com/pricing) for plan limits.

#### Option 4: Self-Hosted PostgreSQL

Any PostgreSQL 12+ instance will work. You'll need:
- Host, port, database name
- Username and password
- Format: `postgresql://username:password@host:port/database`

---

### Deploy to Render

**Prerequisites:**
- GitHub account with this repository forked/cloned
- PostgreSQL database from one of the options above

#### Option A: Existing GitHub Web Service

Use this method if, like the hosted Markdown Mash instance, you redeploy directly from a connected GitHub repository.

1. **Push your code to GitHub** (if you haven't already)

2. **Go to Render Dashboard**
   - Visit [dashboard.render.com](https://dashboard.render.com)
   - Click **New** → **Web Service**

3. **Connect Repository**
   - Connect your GitHub account
   - Select your MarkdownMash repository

4. **Configure Service**
   - **Name**: `markdownmash` (or your choice)
   - **Region**: Choose closest to your users
   - **Branch**: `main`
   - **Build Command**: `npm ci`
   - **Start Command**: `npm start`
   - **Plan**: Free (or upgrade for better performance)

5. **Add Environment Variables**
   
   Click **Advanced** → **Add Environment Variable**:

   | Variable | Value |
   |----------|-------|
   | `DATABASE_URL` | Your PostgreSQL connection string |
   | `ADMIN_PASSWORD` | A strong initial instructor password of at least 12 characters |
   | `JWT_SECRET` | A random value of at least 32 characters |
   | `GUEST_TRIAL_JWT_SECRET` | A different random value of at least 32 characters |
   | `GUEST_TRIAL_ENABLED` | `true` to show **Try It Out**, otherwise `false` |
   | `NODE_ENV` | `production` |

   Generate each secret separately with `openssl rand -hex 32`.
   
   > ⚠️ **CRITICAL - Password Encoding**:
   > If your database password contains special characters (`!`, `@`, `#`, `$`, `%`, `&`, etc.), you MUST URL-encode them:
   > - `!` → `%21`
   > - `@` → `%40`
   > - `#` → `%23`
   > - `$` → `%24`
   > - `%` → `%25`
   > - `&` → `%26`
   > 
   > **Example:** Password `MyPass!@#` becomes `MyPass%21%40%23`
   > 
   > **Tool:** Use [urlencoder.org](https://www.urlencoder.org/) to encode your password
   
6. **Deploy**
   - Click **Create Web Service**
   - Wait for build to complete (~2-3 minutes)

7. **Verify Deployment**
   
   Check the deployment logs for:
```
Connected to PostgreSQL database
Database tables initialized
Markdown Mash server running on http://localhost:<port>
```

   Visit your app at the provided URL (e.g., `https://yourapp.onrender.com`)

#### Option B: Render Blueprint

The included `render.yaml` can create a new Blueprint-managed web service with generated admin/JWT secrets and conservative guest-trial limits. In Render, choose **New** → **Blueprint**, connect the repository, and provide `DATABASE_URL` when prompted.

`render.yaml` does not automatically update environment variables on a separately created GitHub Web Service; use Option A for that setup.

### Post-Deployment Checklist

1. Open `/admin.html` and confirm instructor sign-in works.
2. Select **Try It Out**, preview the sample quiz, and launch the temporary room.
3. Open the join page in another browser or private window and answer at least one question.
4. Open the presenter view and confirm live updates, results, and the finale work.
5. Confirm the trial does not appear in instructor history or analytics.
6. Run one signed-in session, redeploy the service, and confirm its history remains available from PostgreSQL.
7. Confirm `/present.html?session=ROOMCODE` cannot join without using **Open presenter** from the instructor studio.
8. Inspect the browser response headers and confirm `Content-Security-Policy` and `Strict-Transport-Security` are present.

---

### Alternative Deployment Options

#### Railway.app (All-in-One)

Railway can host both your app and database:

1. Connect GitHub repository
2. Add PostgreSQL service
3. Add the environment variables listed below
4. Deploy; Railway automatically provides the PostgreSQL connection URL

#### Heroku

1. Install Heroku Postgres add-on
2. Set the environment variables listed below
3. Deploy from GitHub

#### Self-Hosted / VPS

```bash
# Clone repository
git clone https://github.com/yourusername/MarkdownMash
cd MarkdownMash

# Install dependencies
npm install

# Create and edit the environment file
cp .env.example .env
# Add your database URL, admin password, and two independent random secrets.

# Run with PM2 (process manager)
npm install -g pm2
pm2 start server.js --name markdownmash
pm2 save
```

---

### Deployment Notes

**Render Free Tier:**
- Spins down after 15 minutes of inactivity
- A service can take about a minute to wake after it spins down
- Its local filesystem is ephemeral; persistent classroom data belongs in PostgreSQL
- Perfect for classroom use, demos, and low-traffic deployments

**Database Persistence:**
- All quiz sessions, participants, and analytics are stored in PostgreSQL
- Data survives server restarts and redeployments
- You can view/export data through your database provider's dashboard

### Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | **Yes** | - | PostgreSQL connection string; use Supabase Session pooler for Render |
| `ADMIN_PASSWORD` | **Required for first setup** | `admin123` in development | Bootstrap instructor password; initial production setup requires at least 12 characters |
| `JWT_SECRET` | **Yes in production** | Development fallback | Signs instructor and presenter sessions; production requires at least 32 characters |
| `GUEST_TRIAL_JWT_SECRET` | **Yes in production** | Derived in development | Separately signs guest-trial access; production requires a different value of at least 32 characters |
| `GUEST_TRIAL_ENABLED` | No | `true` | Enables or disables public **Try It Out** |
| `GUEST_TRIAL_TTL_MINUTES` | No | `20` | Trial lifetime in minutes |
| `GUEST_TRIAL_MAX_PARTICIPANTS` | No | `8` | Participant limit per trial |
| `GUEST_TRIAL_MAX_CONCURRENT` | No | `25` | Maximum active trials per app instance |
| `GUEST_TRIAL_STARTS_PER_IP_HOUR` | No | `5` | Trial starts allowed per IP each hour |
| `HOSTED_MODE` | No | `false` | Enables hosted-service room guardrails; leave disabled for unrestricted self-hosting |
| `HOSTED_MAX_PARTICIPANTS` | No | `50` | Participant limit for persistent rooms when `HOSTED_MODE=true` |
| `HOSTED_INVITE_TTL_HOURS` | No | `72` | Lifetime of an instructor verification/setup link; capped at 168 hours |
| `PUBLIC_SIGNUP_ENABLED` | No | `false` | Shows self-registration and sends verification email; requires hosted mode and Stripe billing |
| `RESEND_API_KEY` | When public signup is enabled | - | Send-only Resend API key scoped to the verified sending domain |
| `EMAIL_FROM` | When public signup is enabled | - | Verified sender, for example `Markdown Mash <info@mail.markdownmash.com>` |
| `EMAIL_REPLY_TO` | When public signup is enabled | - | Customer-facing support mailbox, `info@markdownmash.com` |
| `STRIPE_BILLING_ENABLED` | No | `false` | Enables annual hosted billing and subscription entitlements after all Stripe values are configured |
| `STRIPE_SECRET_KEY` | When billing is enabled | - | Stripe secret or restricted server key; store only in encrypted deployment settings |
| `STRIPE_WEBHOOK_SECRET` | When billing is enabled | - | Signing secret for this deployment's `/api/stripe/webhook` endpoint |
| `STRIPE_PRICE_ID` | When billing is enabled | - | Recurring yearly $15 USD Price for the Markdown Mash Hosted Product |
| `APP_BASE_URL` | For hosted invitations or billing | Request origin | Public application origin used for invitation links and Stripe return URLs; use HTTPS in production |
| `NODE_ENV` | **Yes in production** | - | Set to `production` on Render or another public host |
| `PORT` | No | `3000` | Server port (Render sets this automatically) |
| `BIND_HOST` | No | All interfaces | Interface to listen on, e.g. `127.0.0.1` to keep a development server local |

The included Render blueprint enables hosted mode with a 50-participant limit and one open room at a time per instructor. Hosted instructors sign in with a verified, normalized email address and password. The deployment master signs in with the configured password and may leave the email field blank. Account lifecycle changes are checked on every authenticated API request and Socket.IO connection. Public account creation remains off in the blueprint until the operator explicitly enables it.

The database-backed `master` account keeps the deployment-password login and is exempt from both hosted room guardrails. Self-hosted operators can leave `HOSTED_MODE=false` to retain the single-admin deployment login and unrestricted persistent rooms.

An open room is a database session with `created` or `active` status. Ending, recovering, or deleting that room releases the hosted slot. Room creation uses a transaction-scoped PostgreSQL advisory lock, so simultaneous launch requests cannot bypass the limit even if the service later runs in more than one process.

### Hosted Instructor Invitations

In hosted mode, sign in as the deployment master, open **Settings → Instructors**, enter the instructor's name and email, and create a setup link. Copy and share that link directly with the intended instructor. The raw one-time token is returned only in the URL fragment and is never stored in the database; PostgreSQL stores its SHA-256 digest. Activating the link sets the instructor's password, verifies the invited email, and consumes every outstanding link for that account atomically. Creating a replacement link invalidates the earlier one.

Master-created invitation delivery is intentionally manual, which makes it suitable for beta and special customers. Set `APP_BASE_URL` to the canonical public HTTPS origin so generated links do not depend on the request host. The master can grant any hosted instructor permanent or date-limited complimentary access from **Settings → Instructors**, and remains exempt from the 50-participant, billing, and one-open-room guardrails.

### Public Hosted Registration

When `PUBLIC_SIGNUP_ENABLED=true`, the sign-in page offers self-registration. The server creates a pending hosted account, sends a one-time verification link through Resend, lets the instructor choose a password, signs them in, and sends them directly to Stripe Checkout. Responses do not reveal whether an email already belongs to an account, replacement links invalidate earlier links, and self-registration cannot replace a master-created invitation.

The subscription experience is deployment-specific. A copy launched from GitHub does not show public signup or collect payments unless its operator explicitly configures hosted mode, Stripe, Resend, and `PUBLIC_SIGNUP_ENABLED=true`. The official hosted service publishes its [Terms](public/terms.html), [Privacy Policy](public/privacy.html), [Refund Policy](public/refunds.html), and support address at `info@markdownmash.com`; independent self-hosted operators should provide policies for their own deployment and data practices.

For the verified Resend subdomain `mail.markdownmash.com`, use `EMAIL_FROM=Markdown Mash <info@mail.markdownmash.com>` and `EMAIL_REPLY_TO=info@markdownmash.com`. The sending address does not need to be the paid mailbox; replies are routed to the real support mailbox through `EMAIL_REPLY_TO`.

### Stripe Hosted Billing

Markdown Mash uses Stripe-hosted Checkout and the Stripe Customer Portal; card details never pass through the application. Billing is deliberately off by default. To enable the $15/year plan:

1. In a Stripe sandbox, create a **Markdown Mash Hosted** Product and one recurring **$15 USD yearly** Price.
2. Configure and test the Customer Portal with payment-method updates, invoices, and cancellation at period end. Keep plan switching and quantity changes disabled.
3. Add an HTTPS webhook destination at `https://YOUR_HOST/api/stripe/webhook` for `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, and `invoice.payment_action_required`.
4. Apply the ordered SQL migrations, then add the five Stripe environment values above to Render's encrypted settings. Use sandbox values first and set `STRIPE_BILLING_ENABLED=true` last.

The charge is immediate; this is not a free trial. The customer-facing policy is a **7-day money-back guarantee**. After that window, customers may cancel in the Stripe Customer Portal to prevent renewal at the next annual billing date.

Webhook signatures are verified against the untouched request body. Processed event IDs are stored for idempotency, and subscriptions are accepted only when both `app=markdown_mash` metadata and the configured Price ID match. This prevents other Ensemble Methods products in the same Stripe account from changing Markdown Mash access.

## Development

### Local Database Setup
If you are running a local PostgreSQL instance (e.g., via Docker), the default database is usually named `postgres`. You can connect to it using:
\`\`\`env
DATABASE_URL=postgresql://postgres:yourpassword@localhost:5432/postgres
\`\`\`

*Note: The app is configured to automatically disable SSL for local development and enable it for production environments (like Render or Supabase) based on the `NODE_ENV` variable or the connection string.*

```bash
# Run with auto-reload
npm run dev

# Simulate participants for testing
npm run simulate      # 3 participants
npm run simulate 10   # 10 participants
```
## Analytics Dashboard

View detailed insights from completed quiz and survey sessions:

- **Platform Overview**: Quiz and survey counts, participants, quiz-only average score, and survey response totals
- **Session Type Filters**: Separate quizzes from surveys at a glance
- **Session History**: Browse all saved sessions in pages, search by code, title, or Mash group, and filter by group, type, or status
- **Survey Summaries**: Response rate, most-popular choices, and anonymous option distributions
- **Question Difficulty**: Automatic difficulty ratings (easy/medium/hard)
- **Answer Distribution**: See which options players chose
- **Response Times**: Track how quickly participants answered
- **Performance Rankings**: Leaderboard with scores and speed
- **CSV Export**: Download session data for Excel/spreadsheet analysis
- **PDF Report**: For quiz sessions, **Export PDF** opens a dialog for the title, subtitle, prepared by, notes, how names appear (all, top three, hidden), the generated date and whether to include the questions, then a preview. Choose **Save as PDF** in the browser's print dialog to get a two-page report on A4 or Letter paper. If you include the questions, extra pages list each question's full text in quiz order, without answer options

Access via Admin Dashboard → Session History → View Analytics

```
markdown-mash/
├── server.js              # Express + Socket.IO server
├── db.js                  # PostgreSQL database module
├── quiz-structure.js      # Markdown quiz parser (sections, ungraded)
├── security-utils.js      # Opaque tokens and safe CSV helpers
├── package.json           # Dependencies and scripts
├── .env.example           # Environment variables template
├── render.yaml            # Render.com deployment config
├── templates/             # Example Mashes (also served to the host studio)
│   ├── README.md
│   ├── math.md
│   ├── python.md
│   ├── classroom-modules.md
│   └── …
├── demo-quizzes/          # Guest trial template (server-owned)
├── test-simulation.js     # Participant simulator for testing
└── public/
    ├── index.html         # Landing page
    ├── admin.html         # Host dashboard with analytics
    ├── play.html          # Participant view (mobile-optimized)
    ├── present.html       # Presenter view (for screen sharing)
    ├── css/
    │   └── style.css      # All styles
    └── js/
        ├── admin.js       # Admin client logic
        ├── markdown.js    # Sanitized Markdown renderer
        ├── play.js        # Participant client logic
        └── present.js     # Presenter client logic
```

## Database Schema

The app automatically creates these PostgreSQL tables:

- **sessions**: Quiz sessions with unique 6-character codes
- **participants**: Players who joined sessions (with scores)
- **answers**: Individual answer records (for analytics and response time tracking)

All data includes proper foreign keys and indexes for performance.

## Limitations

- No persistent user accounts (participants join per-session)
- No native image uploading (images must be hosted via external URL using standard Markdown `![alt](url)`)

## License

The Markdown Mash source code is licensed under the [Apache License 2.0](LICENSE).
Sidekick artwork is licensed separately under [CC BY 4.0](assets/sidekicks/LICENSE).
The Markdown Mash name, logo, lightning-bolt brand mark, and product identity are
covered by the [trademark policy](TRADEMARKS.md).
