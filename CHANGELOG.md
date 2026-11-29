# Changelog

All notable changes to CareerRat are documented here. This project follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- The Career Ops provider roll is finished. Three upstream providers are not adopted: `sitemap` (it crawls arbitrary employer sites, which can't be done safely in the provider layer), `wellfound` (its robots.txt disallows part of what the scraper reads, so only the native URL builder stays) and `telegram-channel` (it guesses the employer for each post).

### Fixed

- Reading a job page's title and embedded job data no longer slows down on deeply nested markup. Job data blocks are found with one forward scan, and the page parse stops at a nesting depth no real page reaches.
- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.
- The expired-redirect check on a job page's final URL no longer rescans the URL from every query separator. It reads each part of the URL once.
- Finding apply buttons on a job page is now linear on odd HTML. Each control's text is gathered once, closing tags find their control without scanning, and a page nested more than 512 levels deep (or 64 controls inside each other) stops being read after the controls found so far.
- Reading the employer's apply link from a LinkedIn-style `<code id="applyUrl">` element no longer slows down on broken `<code>` markup. The page is scanned forward once.
- Removing duplicate structured job postings no longer compares each posting with every earlier one. Postings are grouped by their fields, and the rule that a missing identifier never conflicts is unchanged.

## [0.26.1] - 2026-11-27

### Fixed

- Switching person in the terminal workspace no longer leaves the screen locked when the new person's workspace is too large to show. The switch now ends on its own signal, and a notice says the workspace was skipped.
- Switching person in the terminal workspace now clears the previous person's jobs and details right away and keeps the screen locked until the switch finishes, so a click on a stale row can no longer act on the new person's workspace.
- The public-fetch safety check now also refuses the local-use NAT64 range (`64:ff9b:1::/48`) and the other non-public IPv6 ranges: discard-only, documentation, SRv6, deprecated site-local, multicast and the IETF protocol-assignment block.
- The public-fetch safety check now treats IPv6 as an allowlist: only global unicast (`2000::/3`) minus the non-reachable special-purpose ranges is fetchable, with the registry's reachable exceptions (such as `2001:3::/32`) allowed. IPv4-compatible `::a.b.c.d` addresses are refused.
- The public-fetch safety check now matches the IPv4 special-purpose registry: `192.0.0.9` and `192.0.0.10` are allowed and the deprecated 6to4 relay range `192.88.99.0/24` is refused, including when wrapped in IPv6.
- `localhost.` and `*.localhost.` with a trailing dot are now refused as local hosts by the public-fetch check and the WebFetch gate.
- A failure while the terminal workspace closes the previous person's session no longer leaves the screen locked. Every switch now ends on one signal, with an error notice if cleanup failed, and the screen also unlocks if the request can't be sent or the connection closes mid-switch.
- Switching person in the terminal workspace now resets the status, currency, pay basis and sort controls, then fills all four from the new person's workspace, so the previous person's filters no longer linger.

## [0.26.0] - 2026-11-27

### Added

- The website now tells the story. careerrat.com opens with what CareerRat does, a short section on how Scott found a job with it and what it learns from results, a cost and privacy list, and two ways in: read the code on GitHub or install with npm. The page title, description, structured data, docs description and llms.txt all use the same one-line pitch.

- The terminal workspace can switch person without restarting `careerrat`. Press `p` or pick Switch person from the F1 palette to choose someone from `careerrat people list`, or your own workspace. The agent and the data watcher restart on that person's root, the header shows whose workspace is open, and a person who doesn't exist is refused with a message.
- The website adds JSON-LD (SoftwareApplication and Organization on the homepage, TechArticle and BreadcrumbList on docs pages), canonical, Open Graph and Twitter metadata on docs pages, lastmod dates in the sitemap, and a generated `llms-full.txt`. `llms.txt` now lists every docs page.
- New job sources: Gupy, PeopleSoft, TalentLink, SuccessFactors classic, TurboHire, Taleez, Viterbit and WP Job Manager sites. The existing SuccessFactors source is updated to the latest upstream and leaves classic career-site URLs to the new source. Gupy needs search keywords on the entry.
- New job sources: ADP MyJobs, ADP WorkforceNow, ApplicantPro, CareerPuck, ClearCompany, Darwinbox, Eploy, InRecruiting, PageUp, Taleo, UltiPro and Zoho Recruit. These are multi-tenant hiring systems, so each company is read from its own careers page.
- New job sources: prace.cz, Platsbanken, jobs.cz, Kalibrr, Tech in Asia, Kariyer.net, Kula, rexx, Tes, VeloraHR, Trakstar, Keka and Homerun. The Czech and Swedish boards need search keywords on the entry, since CareerRat has no profile fallback.
- New job sources: Bizneo, Computrabajo, Goldman Sachs, Google (first results page), HireHive, ITjobs, Magneto365, NEOGOV, OCC, Paycom and SchoolSpring. A board that is cut short is reported as partial.
- New job sources: Aldi Nord, Apple, BWI, Bulldogjob, Deel, Bolt, Dover, Paylocity, Polymer, RedRover, Notion careers pages and JazzHR. Each reads a public careers board.
- New job sources: Atlassian, Factorial, HiringRoom, Generalist World, GermanTechJobs, Startup Jobs, the Python.org job board, Prevue APS, HiBob, InHire, Remote.com and AppliTrack. Each reads a public careers board.

### Fixed


### Changed

- Docs and the public roadmap now say CareerRat is a terminal product. The README status block, the browser workspace page, the architecture notes, the QA ledger, the code signing policy and the security policy's supported versions (0.26.x) are updated. A new guard test keeps the browser and desktop product from coming back.
- The SmartRecruiters, Meituan and Alibaba sources are updated to the latest upstream. SmartRecruiters keeps each posting's id so the same posting under a company's own careers page counts once, and reads departments and job types. Meituan and Alibaba report a board as partial when a page fails or comes back short, and skip a posting with an unusable id instead of losing the whole page. Very long job descriptions are still cut and marked partial.
- The Ashby, Consider and Recruitee sources are updated to the latest upstream while keeping CareerRat's own handling. Ashby reads salary from compensation tiers and picks the widest range it can read. Recruitee reads every language version of a posting, joins all of its places, and reports a changed response as an error instead of an empty board. Consider's first page request now goes through the same guarded fetch as the rest.
- The Greenhouse and Workday sources are updated to the latest upstream while keeping CareerRat's own handling. Greenhouse reads a board too large to fetch with every description inline as a plain list, and can fetch descriptions for just the postings that match your titles when `greenhouse.fetchDetails` is set on that source. It also keeps every office for a posting and reports a partial board. Workday keeps one key per requisition across a tenant's sites, reads more of boards that cap how deep a search can page, and says whether a cut-short board is worth retrying. Full job descriptions still stay capped and marked partial when they are very long.
- Career Ops provider snapshot: the pin moves to upstream `13786939` and the shared helpers the new job-board sources need are in place (board truncation, posting close dates, HTML and entity text, salary, country and employment-type parsing). No new source is turned on yet, and the 70 upstream sources still to come are tracked as pending in the parity manifest.
- The Teamtailor, Workable and Hacker News sources are updated to the latest upstream. They had been held back on older copies; the transport they needed now goes through the same private-address and size guards as every other source.
- The VDAB, We Work Remotely, Working Nomads, Welcome to the Jungle and Yourator sources are updated to the latest upstream. VDAB marks a board partial when it is cut short, and We Work Remotely and Welcome to the Jungle read employment type.
- The Tencent, The Hub, The Muse, TKMS and Torre sources are updated to the latest upstream. The Muse is the largest change: it reads the search page's job count, stops with a plain message on a layout change instead of returning an empty board, and names a Cloudflare challenge.
- The Phenom, Pinpoint, Radancy, RemoteOK, Remotive, Remotli, Rheinmetall, Rippling, Senjob and softgarden sources are updated to the latest upstream. Rippling reads postings from the careers host with a per-posting id, and Radancy and Pinpoint report a board cut short by a page cap as partial.
- The Just Join IT, Landing.jobs, Larajobs, Lever, Manfred, MokaHR, MyCareersFuture, NoDesk, Oracle Cloud and Personio sources are updated to the latest upstream. Lever, Oracle Cloud and Personio now read department, employment type and work model, and MokaHR and MyCareersFuture mark a board partial when it is cut short.
- The ITviec, Jibe, Job Bank Canada, Jobicy, Jobspresso, JobStreet, Jobvite and JOIN sources are updated to the latest upstream. Jibe and JOIN report a board they could not read in full as partial, and Jobicy validates its filter values before they reach the request.
- The Feishu Jobs, Garena, Gem, Getro, Glints, Heckler Koch, HigherEdJobs, Himalayas, IBM and iCIMS sources are updated to the latest upstream. Glints now marks a board partial when a page fails mid-walk, and Getro names the hard page cap in its truncation warning.
- The BambooHR, Beesite, Breezy, Built In, CareerViet, Comeet, CryptocurrencyJobs, Cornerstone, Dassault, Deutsche Bahn, EchoJobs and Eightfold sources are updated to the latest upstream. BambooHR now tells a dead or suspended board apart from an empty one by reading the redirect without following it, reads the posted date, and adds a stable id per posting.
- The a16z speedrun talent, Agentic Jobs, Amazon, Arbeitnow, Arbeitsagentur and Avature sources are updated to the latest upstream. Amazon lists every city of a multi-city job and reads a whole board by its reported size, a16z speedrun talent supports filters and job details, Arbeitsagentur marks a board partial when a keyword fails, and Avature reads per-country opening pages.
- The `doctor` company-board hint counts the public adapters CareerRat actually ships instead of the upstream total.
- The sitemap no longer lists the old dashboard stub, and the stub is marked noindex.
- CI: every ci-verify and security-actions job now has a timeout, so a job that hangs in a harden-runner or post-step fails in minutes instead of running to the 6-hour default.
- The npm publish workflow now installs the packed tarball with `--omit=dev` and runs the installed `careerrat` before publishing, so a runtime import of a dev dependency fails the release instead of shipping.
- CI: the main-only `web-build`, `windows-package-smoke` and `browser-application-prep` jobs no longer build the web app, the Windows installer or the visual-contract app. `web-build` runs the packed npm install smoke, `windows-package-smoke` runs the `[win32]` tests plus that smoke on Windows, and `browser-application-prep` runs only the live application-preparation tests. The job names stay because the main ruleset requires them.
- The browser entry points are retired. `careerrat tracker-dev`, `careerrat start --browser`, `--port` and `--no-open` print a retired message and exit 1 (`start --no-dashboard` still works). The npm package no longer ships `apps/web/dist`, and the `serve`, `tracker:dev`, `app:dev`, `app:build` and `prepack` scripts are gone. `careerrat update` no longer restarts a running browser workspace. If `.internal/tracker-dev.pid` points at a live tracker-dev process, it prints the pid and the `kill` command and leaves the process alone.
- CI: the `web-build` job now fails if `npm pack --dry-run` lists any `apps/web` path.

### Removed

- The browser product is deleted: the `apps/web` app, `src/cli/tracker-dev.mjs`, the 25 HTTP route modules, the dev server and the web-only runtime glue, along with the tests that only exercised them. `careerrat tracker-dev` and `careerrat start --browser` still print the retired message and exit 1. Nothing the terminal workspace or the CLI runs depends on the removed code.
- The Electron desktop app (`apps/desktop`), its release workflow (`desktop-release.yml`), the Homebrew cask generator, the `desktop`, `desktop:fresh`, `desktop:dist` and `desktop:release` npm scripts, and the Electron PDF renderer hook in document export. PDFs render with Playwright Chromium only. The Mac app ended at v0.19.2; npm is the only way to install CareerRat.
- `docs/WINDOWS.md` is now a short "Windows: install from npm" page, and `docs/RELEASE.md` drops the retired Mac build and Homebrew cask sections.
- The in-app agent engine (`workspace-agent.mjs`, its write logs and auto-apply helpers, the issue-report builder) is deleted along with the tests that only drove it. The `configure`, `report-issue`, `email-comms` and `calendar-sync` skills drop their "Ask workspace" sections, and `coach-gaps` no longer describes a workspace-intent path.
- Discovery and deep-ingest code that only the browser product reached is deleted: the company proposal flow and public careers scanner, the deep-ingest repo and source scanners and proposal builders, the sourcing worker manager, the browser source capture, the adjacent-role coach and the paste-intake classifier, dispatcher and matcher. `config/paste-intake-routes.json` stays, since AGENTS.md parity still checks it.
- The private-account browser flows (Apple Mail ingest, browser session, adapters and workflows, contact identity), workspace export, the interview dossier and its PDF, the one-off answer builder, the LinkedIn provider, the scheduling plan, the Orca apply executor and the pre-Textual TUI runtime are deleted. `interview/packet.mjs`, `automation/mail-access.mjs` and `coaching/plan.mjs` stay, since skills call them.
- The `resume-extract` and `intake-extract` skills are retired with their schemas, runtime allowlist entries and exact-read roots. They were only ever started by the browser server, so the skill count is now 26 and no skill runs through the embedded runtime by default.

### Fixed

- A blocked Adzuna search request no longer prints your app id and key in the error message.
- The operator roundup's "Status changes" section counts only real status changes, not field edits, evaluations or approvals.
- Removing a person with `--purge` now refuses while CareerRat has their workspace open, and backs their database up as a consistent copy instead of copying the live WAL files.
- Restoring a backup stages the copy beside the live database first, so a failed copy leaves the live database untouched.
- Two processes opening the same workspace can no longer apply the same database migration twice.
- Undoing an evidence, deep-intake or re-rank change from the thread now re-checks the value inside the same write as the undo, and a re-rank undo restores every row in one transaction, so a change that lands in between is reported as changed again instead of being overwritten.

## [0.25.2] - 2026-11-23

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- CI no longer repeats a pull request's checks when it merges into a dev branch, and pull request runs cancel when a newer commit lands but main runs don't.
- CI skips the main-only web, website and browser jobs on dev pull requests unless the files they build changed. The promotion pull request into main still runs all of them, and the Windows package smoke runs only there.
- The browser CI jobs run inside Playwright's own container image, pinned to the Playwright version in the lockfile, instead of installing browser system packages with apt on every run.
- The required `tests` CI job now fails if line or function coverage drops below 80%. Codecov's statuses stay informational.
- The README Codecov badge tracks the default branch instead of a pinned dev branch.
- The README shows the Qlty maintainability badge.
- The LICENSE copyright holder is now CodesWhat.

### Fixed

- Disposing an agent pane right after it starts now also stops the child when its process group hasn't formed yet, so the test run can't hang on a surviving child.

## [0.25.1] - 2026-11-21

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- CI retries the Playwright browser and OS dependency install up to three times instead of failing on a stalled package mirror.
- The Greptile second-opinion caller runs on `pull_request` instead of `pull_request_target`, ahead of GitHub blocking that trigger on public repos from 2026-12-02.

## [0.25.0] - 2026-11-18

### Added

- `careerrat evaluate <job> --write` saves the verdict in a database workspace, so coaching and review approval work from the terminal. An unknown option on `evaluate` now exits 64 instead of looking like a REVIEW verdict.
- In auto mode, answering the last open question on a paused application picks it back up and submits it when nothing else is blocking. LinkedIn, attestation answers, unresolved fields and uploads still stop before submit.

### Fixed

- Two different postings on the same site no longer count as the same job just because their links differ only in an id parameter like `referenceId`. Links that differ only in tracking parameters still match. One rule now decides this everywhere, and existing saved links and the shared job cache are migrated to it.
- "A & B" and "A and B" (and legal suffixes like Inc.) are recognized as the same company when checking what you already track or excluded.
- The terminal workspace refreshes much faster on large job lists.
- `check:jobs` checks links in parallel (8 at a time, 2 per host), skips duplicate links, and leaves out rejected, withdrawn, cut and closed jobs unless you pass `--include-closed`.
- Regenerating an application packet keeps the new open questions it finds, so a packet can't stay marked ready to upload after a required question appears.
- The "no response after applying" follow-up stops after the configured number of nudges. Other messages on the thread don't count toward it.
- Searches skip scoring titles that are nowhere near your targets, so large scans finish faster with the same results.
- `careerrat update` installs new dependencies when a release adds them, runs install scripts only for packages the reviewed allowScripts list approves, and tells you exactly what to run if it has to stop. It also reports a failed health check instead of saying the update succeeded.
- Outreach and reply drafts are fact-checked like every other document, and a draft with an invented number, employer or tool is held instead of sent.
- Applying stops, with nothing submitted, when a site says you've hit its application limit or your account is restricted.
- Screening answers no longer match a tool name inside another word ("Go" in "government", "Java" in "JavaScript"), only answer plain "have you used X" questions, and never override an answer you reviewed.
- Attestation and AI-use questions are never filled or submitted for you, even if an answer for them was saved, and the submit check refuses a page that shows one.
- `careerrat apply submit` refuses jobs already applied, interviewing, withdrawn or cut, and a refusal no longer resets their status or clears interview details.
- Required fields CareerRat can't read back count as unanswered, so a form with blank required questions isn't submitted.
- The submit check reads the whole page, including embedded frames, and refuses if part of it can't be read.
- Work-arrangement questions are answered for the arrangement actually asked about, and saved answers keep every paragraph.
- `evaluate --write` won't save a verdict onto the wrong application when the job file points somewhere stale.
- Strategy findings point at the exact jobs they're based on, with a true count.
- `careerrat doctor` reports how many searches can actually run and how the last one went, instead of counting run history.
- A scheduled follow-up checks again that it's still needed right before it runs.

### Security

- Patched minimatch in the desktop build tooling (GHSA-g3hv-75wg-m249). CI now fails on high-severity production advisories, and Renovate waits three days before proposing a new release.

## [0.24.4] - 2026-11-17

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- Titles you save in a secondary role bucket now score the same as your primary titles, so a "Staff UI Engineer" you listed is no longer cut for falling below a "Staff Frontend Engineer" target. Titles that only share a generic word like "engineer" still score lower.

### Privacy

- careerrat.com and its docs now send no analytics when your browser has Do Not Track or Global Privacy Control turned on. The analytics library's cookieless mode was skipping that check. Events also report the site as `careerrat`, matching the other CodesWhat sites.

## [0.24.3] - 2026-11-13

### Security

- Personal privacy sentinels now come from private configuration. Trusted releases require that configuration; ordinary PR and fork CI can run without the private list.
- Updated the development SDK's Hono, Node HTTP adapter and body-parser dependencies to patched releases within their existing version ranges.
- The updater rejects nested and differently named workspace marker files instead of treating them as safe package content.
- The direct legacy server entry point refuses unpatched Node.js versions before starting, matching the main CLI guard.

### Fixed

- Company renames move the job's Documents folder after the saved update, including archived jobs. Destination conflicts preserve both folders and report that the canonical update committed.
- Privacy and source documentation now distinguish canonical SQLite storage, compatibility exports and legacy paths.
- Blank packet cut signals no longer force every job into review. Profile string limits count Unicode code points, and the skill-shape evaluator refuses a missing lane name before discovering AI runtimes.
- Native form selects preserve exact option values, including internal line separators and case-sensitive aliases, and try exact values before normalized label matches.
- Qualified the remaining README install and fact-checking claims and refreshed the public roadmap to reflect the shipped terminal workspace.

## [0.24.2] - 2026-11-05

### Fixed

- Corrected the terminal docs for legacy storage, browser-backed search, History, interview packets and dates, native build fallback, and which artifacts are fact-checked.
- The public website serves robots.txt, a sitemap of its public pages and docs, and an llms.txt documentation index.
- The docs home page title names CareerRat Docs once.

## [0.24.1] - 2026-11-04

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- The website and docs use the terminal workspace's Nord palette, compact borders and monospace details. The homepage leads with the workspace and install commands, and the social preview matches.
- The website, README and docs now show the terminal workspace, with demo screenshots of saved jobs, the Fit report, Changes and Activity. The old workspace tour URL links to the new tour.

## [0.24.0] - 2026-11-03

### Added

- The terminal workspace has an Activity tab. It shows each search's progress, the number of jobs found and the run's health, with Cancel while a search runs and "Review new matches" when it finishes.
- Search jobs in the terminal workspace starts the background search straight away. Review matches, Apply selected and Add context are marked as agent actions.
- Generated résumés, cover letters and answers are fact-checked. A number, tool, employer or name that isn't in your résumé, profile, evidence or stories is rejected. `careerrat fact-check` checks outreach drafts the same way.
- Cover letters and answers get one review pass that can't add facts. Phrasing that sounds machine-written (stock words, em dashes, "not just X but Y") is flagged and rewritten. You can turn the review off in modes.
- `careerrat outcomes` gives honest outcome rates. In-flight jobs are left out, no percentage is shown below five finished outcomes, and results are broken down by fit band.
- `careerrat recruiter-check` flags outreach that looks fake: a sender domain that doesn't match the company, no public posting, a request for payment, or a request to run code.
- `careerrat rules` turns your corrections into writing rules. Undo removes a rule.
- Indeed is used through its official connector when it's already connected. CareerRat doesn't scrape it.

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- The terminal component now ships ready-made builds, so installing on Linux no longer needs a compiler.
- The Changes tab shows each change in plain words, like "Fit floor: 62 → 80", with one compact row of controls.

### Fixed

- Shift+Enter in Ghostty, set up the way Claude Code configures it, now reaches the agent as a newline instead of Enter.
- A Word file that expands to a huge size is rejected before it's read.
- Uploading résumé A, then B, then A again leaves A as your current résumé.
- A background search that's slow to start on a busy machine is no longer reported as failed.
- A source whose page cap you set yourself no longer marks every search as degraded.

## [0.23.0] - 2026-11-02

### Security

- Raised the minimum Node.js to 24.22.1 for the Brotli decoder fix (CVE-2026-111497).
  `careerrat` now refuses to start on an unpatched Node (older 24.x, any 25.x, or
  26.x before 26.12.1) and prints the upgrade step.

### Added

- `careerrat start` now opens the terminal workspace: a clickable Textual view
  beside native Claude or Codex chat, with status and pay controls, saved
  requirement reports, captured job descriptions, conversation history and a
  guarded Undo. It needs Python 3.11+ with venv; the first launch installs
  hash-locked dependencies in a private environment.
- Run CareerRat for other people. Each person gets an isolated workspace, with
  `--for <name>` on any command, a recorded authorization, a purge command, and
  guards on the AI route and attestations.
- Operator-run roundups for the people you run CareerRat for. Each person has a
  contact and consent record, and nothing is sent without it. Roundups go out by
  Resend or SMTP. Recruiter-reply drafts go to the person, never to the
  recruiter, and employer mail stays draft-only.
- Shared posting cache for multi-person setups. A board is fetched once, reused by
  other people's scans inside a 6 hour window, and new postings are matched
  against each person's own targeting and saved to their workspace as
  `shared-cache`. The scan summary lists "Also matched for" counts. Opt out per
  person or turn it off globally (docs/SOURCES.md).
- More job sources. Search can use USAJobs (free key) and Adzuna (paid key) when
  their keys are set, and new searches also include Himalayas, Jobicy and, for
  tech roles, Hacker News "Who is hiring". A missing key is reported on that
  source instead of returning nothing.
- Related titles. Search shows titles close to your target (like "Staff UI
  Engineer" when you target "Staff Frontend Engineer"). They rank below exact
  matches, and wrong-seniority or excluded titles are still cut.
- A job board that comes back not found on two runs in a row is skipped until a
  14-day re-check. `scan:sourced --recheck-dead` checks them right away, and each
  run lists dead sources with the next step.
- `check:jobs` asks Greenhouse, Lever, Ashby, Workable and SmartRecruiters directly
  whether a saved job is still open, and lists jobs closed since the last check. A
  job is only marked closed when the board says it's gone.
- ATS sweep: drop a `config/ats-sweep-slugs.txt` (or `.json`) of employer board
  slugs in the workspace and scans also check those boards for roles that match
  your targeting. No slug data is bundled.
- Optional AI rerank (`search_preferences.ai_rerank.enabled` in targeting.yml, off
  by default): the top results get a short fit note and a suggested order from
  your AI. It never filters, hides or reorders results, and says so plainly when
  no AI is set up.
- Scans go easy on each host: a concurrency cap, a minimum gap between requests,
  and a wait-and-retry on 429 or 503 that follows Retry-After. The scan summary
  reports how many requests were rate limited.
- Scans rank ghost-looking and reposted postings lower with a visible reason
  (evergreen wording, very old, or the same role showing up under new links across
  scans). They are never cut.
- Configured-source searches can run in bounded background workers. Add context
  captures dropped files privately before handoff; text, Markdown, DOCX and email
  share the existing extractor. Unsupported formats retain their original file for
  follow-up.
- `careerrat data backup` and `careerrat data restore` save and bring back the
  database. A restore saves your current database first and needs `--yes`.
- CLI commands read and append durable job or workspace history, list recorded
  knowledge changes, and undo them through the existing stale-write checks.
  Settings and evidence commands record supported changes and their guarded Undo
  in the same transaction.
- `npm run bench:search` breaks cut good postings down by reason, and
  `-- --why <id>` explains one posting's path (title decision, score, the stage
  that cut it or its rank).
- `careerrat doctor` and the scan summary say when your targeting has no related
  titles or commute cities, which lowers recall for workspaces set up on older
  versions. Run search setup to add related titles.

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- CareerRat no longer applies through LinkedIn, Easy Apply included, because
  LinkedIn's User Agreement bans automation. A LinkedIn job now applies at the
  employer's own link when one is found. Otherwise CareerRat opens the LinkedIn
  page, clicks nothing, and marks the job as waiting on you until you say you
  applied. The `linkedin` apply setting is retired; older settings files that
  still have it load fine and are ignored.
- Search cuts generic wrong-seniority titles (VP, Chief, Head of, Director,
  intern, new grad, residency, junior, associate) when your targeting has a
  seniority ladder, unless the ladder lists them.
- A title that is only adjacent to a target title is scored lower and says
  "adjacent to target title" instead of claiming a match.

### Fixed

- Applying no longer presses Submit with a required question or upload left
  unanswered. Fields marked only with an asterisk, custom text boxes, fields with
  no label, and upload buttons worded like "Upload your resume" are now counted.
  A required upload CareerRat has no file for stops the run and is listed, and a
  file the site didn't keep no longer counts as attached.
- Typing a dropdown answer that contains a line break no longer risks pressing
  Enter and submitting the application form early. Line breaks become a space.
- Essay questions that only mention words like "race conditions" or
  "veteran-owned" are no longer skipped as self-identification questions, and a
  required self-identification question now stops auto-submit instead of
  vanishing.
- Form filling no longer puts your phone number in "Phone extension", your
  portfolio in "Company website", or your how-did-you-hear answer in "open
  source" questions.
- A job page that just mentions a submitted application is no longer recorded
  as Applied. A confirmed submission is still reported if the confirmation
  screenshot can't be saved, instead of saying the application never opened.
- `data app set-status` rejects statuses CareerRat doesn't know (including
  `submitted-unverified`) and records the applied date, so follow-up reminders
  fire. `automation status` warns when a leftover `automation.yml` is being
  ignored, and a missing browser now says to run `npx playwright install chromium`.
- Job links that answer with a block, rate limit or server error, or that load as
  a nearly empty page, are no longer called "closed". `--verify` and `check:jobs`
  keep them and say they could not be checked. `check:jobs` also prints a summary
  and exits 1 when no link could be checked.
- A pasted job link that returns an error page is no longer saved as the job
  description. A 404 reads as a closed job, and a site that could not be reached
  reads as unreachable, not as "does not identify one specific job posting".
  Network errors now keep their cause.
- Sources that came back short (cut off, partial pages, ignored settings) now
  count against search health, are listed in the run summary, and keep their
  last-run time so the next search covers the gap. `scan:sourced` exits 3 when
  half or more of the sources failed, or when only browser-only sources were left
  to read.
- Company boards that return an error or no jobs are remembered and looked up
  again. A company on a shared job-board host no longer picks up another
  company's cached board.
- A company check that could not reach the board is retried the next day and no
  longer rejects a good pending suggestion on Refresh.
- Careers pages that could not be fetched are reported as unreachable, and company
  lookups that fail are counted instead of vanishing.
- `careerrat ingest --write-config` keeps your saved searches and their last-run
  times.
- A stored `--query` now reaches providers that read keywords, and the RemoteOK,
  Remotive and Working Nomads feeds keep the job description they already return.

## [0.22.0] - 2026-10-31

### Added

- Keep a separate workspace for each person with `careerrat people` and
  `careerrat --for <name> <command>`.
- Candidate knowledge changes carry saved before/after values and Undo.
  Grounded onboarding, evidence, coaching, strategy and LinkedIn suggestions
  can be saved directly; changes that loosen honesty still need confirmation.
- Company-health checks and gap coaching run when their triggers are met.

### Fixed

- The terminal workspace now says when the agent stops, can't be found, or can't
  load its skills, in a line that stays on screen. Requests with no agent open a
  box you can read and copy, instead of a greyed-out line. Status messages and
  notices stay up long enough to read, and an idle workspace no longer re-reads
  your saved jobs over and over.
- A damaged saved database now shows its real error in the terminal workspace and
  exits with a failure code, instead of opening empty.
- Read saved JD works for jobs whose description was saved as text, not a file. A
  dropped PDF or image that couldn't be read now says "Saved, but not read yet".
- `careerrat doctor` fails on an invalid saved search or company config, reports
  whether the terminal workspace and an agent are ready, and `--network` checks
  that source scans can reach the internet. `check:jobs` says when no link could
  be checked and exits with a failure.
- `careerrat start` rejects unknown options and exits with a failure when the agent
  you named isn't installed. `companies --remove` of a name that isn't tracked
  exits with a failure.
- The update check script is now included in the npm package, so the "newer
  version available" notice can work for installed copies.
- `data init --demo` now refuses to run over a workspace that already has data
  (use `--force` to override), so sample jobs can't replace your profile.
- `data import` keeps the candidate settings already saved in the database
  instead of reverting them to old YAML files (`--force-candidate` overrides).
- A database written by a newer CareerRat is refused instead of silently opened.
- `data app set-status`, `schedule-interview` and `--follow-up-due` reject
  unknown statuses and invalid dates. `data app upsert` and `sourced promote`
  refuse to overwrite an existing application (`--replace` is explicit).
- `evidence add --write` says so and exits 1 when the claim was a duplicate.
  `data changes undo` exits 1 when the undo is refused. `data candidate patch`
  errors name the bad field.
- `activity backfill` writes to the database, and `activity prune` says it
  can't run on a database workspace instead of trimming a generated file.
- Help text for `automation` and `tracker` no longer says defaults are off or
  that copying a snapshot back restores a database workspace.
- Incomplete resume extractions fail clearly and can be retried instead of
  silently saving a title without the source resume's experience.
- Workspace import accepts YAML flow collections and migrates retired settings.
- Application verification rejects instructional examples and partial confirmation
  URLs while preserving genuine receipts and the single-submit rule.
- Company discovery pins validated public DNS addresses and bounds careers-page
  downloads by size and a deadline that includes reading the response body.
- Updated dependencies with security fixes for schema validation, test tooling,
  and the retained desktop build tools.
- The update notice works for npm installs: the background update check script
  now ships in the package.
- Re-running `careerrat ingest --write-config` keeps your hand-added searches and
  each search's run history. It only adds searches that are missing.
- `careerrat lint-placeholders` fails on a path that doesn't exist or a file type
  it can't read, instead of saying no placeholders were found. It also catches
  bracketed fill-ins like `[Hiring Manager]`, and skills now call it as a normal
  `careerrat` command.
- The older `npm run scan:sourced` and `npm run check:jobs` exit with an error when
  every source or link couldn't be reached, instead of reporting a clean run.
- The terminal workspace tells you when CareerRat skills couldn't be installed for
  the agent, instead of starting with none and saying nothing.
- Commands the skills name now work as written: `careerrat evaluate`, `questions`
  and `export` find `workspace/...` files, `stories match` reads a saved job file,
  `linkedin-proposals latest --status any` and `approve` work from a terminal, and
  an unknown `modes allows` operation, a mistyped `tracker` or `doctor` option, or
  an unrecognized `app set-status` value is rejected instead of ignored. A test
  checks every command, option and script the skills name against the real CLI.
- `careerrat data verify` also checks the tracker file against its schema, and
  saving a conversation with an unknown message direction or bad timestamp is
  refused, so `data verify` and `tracker --verify` agree.
- `careerrat evaluate` reads a saved job that has no "Job Description" heading from
  the text after the header, and warns when a file has no job text at all.
- When an AI call fails, the message says why in plain words (rate limited, not
  signed in, program not found) without echoing anything the provider sent back,
  and a failed call is no longer labeled as AI output.
- A coaching plan or job evaluation that the AI never produced is no longer saved
  or shown as a real result. CareerRat says it could not evaluate, and doesn't
  offer Coach or Approve on it.
- Calendar busy times can be re-ingested with `--window <start>..<end>`, which
  replaces what was stored for that span, so cancelled meetings clear and a free
  calendar can be recorded.
- A search started from the terminal now finds an installed, signed-in Claude or
  Codex, and the search summary says why the AI steps didn't run when they didn't.
- With no writing samples, the style calibration says "not calibrated" and exits
  with an error rather than saving a placeholder that later drafts treat as set.
- `careerrat doctor` reports an unreadable AI settings file, and counts plugins as
  verified rather than runnable.

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- Browser capabilities are on by default and can be turned off individually.
  A disabled capability produces a clear note instead of another permission
  prompt. Required application and evidence checks still apply.
- An unanswered screening question flags the affected job while other work
  continues. That application stays blocked until the answer is resolved.
- Renovate owns dependency update PRs. Major upgrades wait in its dependency
  dashboard; the retired Mac release workflow gets no further updates.

## [0.21.0] - 2026-10-27

### Added

- CareerRat now submits an application itself when it's complete and verified.
  Every required field has an answer, required uploads are attached, exactly one
  clearly labelled submit control is on the page, and the fit gate is KEEP or a
  REVIEW you approved. It presses Submit once, then looks for a confirmation
  page. This is the default.
- `careerrat automation submit manual --write` turns that off. CareerRat fills
  the form and stops for you to press Submit. `careerrat automation status` shows
  the current setting.
- When CareerRat doesn't press Submit, it says why and hands you the form.
- The job thread shows "What was sent" after an automatic submit.

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- If no confirmation page shows up after Submit, the application is marked
  submitted-unverified. CareerRat never retries the click and asks you to check
  the site.
- The README, agent instructions, skills, docs and disclaimer now describe
  automatic submit and the manual setting instead of saying you always press
  Submit. The permission prompt for form preparation says the same. The honesty
  and evidence rules are unchanged.

## [0.20.0] - 2026-10-26

### Added

- `careerrat start` opens the browser workspace on its own, without starting a
  terminal agent. `careerrat start claude` and `careerrat start codex` still
  open a terminal session, and `--no-open` serves the workspace without opening
  a tab.
- Saved exports go to `Documents/careerrat`, with one folder per job. A job you
  reject, withdraw or close moves to an archive folder, and reopening it moves
  it back. Earlier versions of a document are kept.
- Today's conversation points at your next application: either the one ready
  for you to check and submit, or a saved role you can start applying to. Once
  you have applications, it asks you to paste rejections, interview invites,
  offers or recruiter feedback so they shape later searches.

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- CareerRat now ships through npm only. The Mac app ended at v0.19.2: it keeps
  working, but there are no more Mac builds or Homebrew cask updates. Install
  or update with `npm install -g careerrat`.
- When a supervised application is filled and waiting, its next step reads
  "Open form to review & submit" and tells you to come back and choose
  "I applied" once it's sent.

### Fixed

- PDF export works from an npm install, not just a source checkout. The browser
  renderer is now a runtime dependency.

## [0.19.2] - 2026-10-25

### Fixed

- Bundled libraries with published security advisories are updated in both the
  app and the desktop runtime: the HTML sanitizer, the HTTP client, the schema
  validator, and the source-map helper. No change to how CareerRat behaves.
- The website and documentation analytics record the page a visitor arrived
  from, under the same privacy settings as before.

## [0.19.1] - 2026-09-08

### Fixed

- Evaluating a scanner-saved posting reads the full job description instead of
  treating its body as empty and losing requirements and fit signals.
- Inbound recruiter messages stay with their own application when two jobs share
  a company and title. Creating a thread cannot overwrite another thread with
  the same generated name.
- Scheduling checks every saved busy block, so old calendar history and long
  calendars no longer hide future conflicts.
- Prepared scheduling replies remove past, invalid, and conflicting proposed
  times from their text as well as their structured slots.
- DOCX conversion keeps the app responsive, stops stalled or cancelled converter
  processes, and preserves completed files when an export fails.

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- Refreshed the README highlights, application and scheduling guides, public
  roadmap, and supported release information.

## [0.19.0] - 2026-09-08

### Added

- Three new job sources: Built In (a board-wide search, so it only scans once
  you configure a query or category), Collage HR, and Garena's careers site.
- Sort the Search results and the Pipeline list by fit, posting date, or last
  update.
- The job panel draws the pay band as a range bar with your target marked, and
  says whether the band was posted by the company or estimated.
- Once a company-health check has run, the job panel shows its rating and
  where it came from. It never starts a check on its own.
- Paul's read on your search: a card in Today's conversation with the source
  and role lane that are working best, and how many applications have gone
  quiet.
- Add each scheduled event to Google Calendar, Outlook, or a calendar file
  from its own row.
- People shows suggested outreach from your saved companies, with the role and
  fit, kept apart from people you've actually talked to. Contacts now show
  where they came from, such as LinkedIn.
- Activity entries tied to a job open that job when clicked.

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- A short public roadmap is back at the repo root. The UI/UX research notes
  and the retired port-parity audit left `docs/`; they were working notes, not
  product documentation.
- Stale and ghosted applications are muted and labelled in the Pipeline list,
  not only in the funnel.
- A fit score that is still a first guess shows as `~72`; it drops the tilde
  once the job has been evaluated.
- Interview rounds you've already done sink to the bottom of their day and
  render muted.

### Fixed

- An iCIMS posting no longer loses its location when an earlier location entry
  on the same posting is unavailable; it now checks every entry instead of
  just the first.
- The submit confirmation and the engine-down screen now take keyboard focus,
  keep Tab inside the dialog, close on Escape where a close exists, and hand
  focus back when they go away. Stacked dialogs no longer steal each other's
  Escape.
- Paul's read on your search counts every quiet application, not just the
  four it lists, and only counts employer replies as responses, so withdrawing
  before anyone answered no longer inflates the rate.
- "Recently updated" in Search and Pipeline follows the last real touch on an
  application, such as a logged call, instead of the date you applied.

## [0.18.2] - 2026-09-05

### Added

- Export a resume as plain text from the app, alongside PDF and DOCX. The
  file lands in your Downloads folder and the export dialog names it.
- A new Engines page in the docs explains why Claude Code and Codex are the
  two supported engines, what each readiness check looks for, and what
  happens when an installed engine is too old.

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- Workday postings are keyed by their requisition id the same way in search
  and in deduplication, so the same job no longer shows up twice when it is
  reached through two URLs.
- CI now fails when the install-script allowlist drifts from the dependency
  tree, so a dependency bump can no longer run an unreviewed install script.

### Fixed

- Search runs that hit a persistence conflict now report it instead of
  claiming success, and the affected postings survive a restart.
- Long Workday hostnames no longer cause two different requisitions to share
  one stored row.
- The Doctor check verifies the engine binary it is about to run, not a
  cached copy, and on Windows it cleans up the engine's whole process tree
  when a version probe hangs.
- Doctor checks the whole launcher chain of a selected engine (launcher,
  wrapper, interpreter and payload) before running it, and says which part
  changed when a cached verification no longer matches.
- Two Workday requisitions that differ only by underscore or hyphen, or by
  a trailing sequence number, are stored as two jobs instead of one
  overwriting the other.
- Snapshot deltas report a posting that bridges two earlier ones as a
  conflict instead of hiding a removal.

## [0.18.1] - 2026-09-03

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- Completed sections in the What Paul knows panel collapse to a single line
  with a Done mark; open one with its chevron to see or edit the details.

### Fixed

- The desktop update checker drops settings keys left over from older versions
  instead of carrying them forward.
- Starting the app no longer flashes the first-run setup screen before the
  chat loads; a short boot screen shows while CareerRat checks your
  workspace and engine.
- A Claude Code older than 2.1.241 can no longer be picked as the engine; the
  picker shows Update needed with the installed and required versions and an
  Update Claude Code button that runs the installer from inside the app.
- A workspace that only needs the voluntary self-identification confirmation
  no longer flashes the boot screen over that prompt on start.
- Restart and install can no longer be cancelled by an update check that
  runs during shutdown: accepting the install locks the downloaded update in
  place, a routine check never replaces a downloaded update or stacks on one
  in flight, the scheduled check is disarmed before teardown, and a quit that
  stalls now ends the app instead of hanging it with its runtime torn down.

## [0.18.0] - 2026-09-03

### Added

- The evaluate-job verdict now includes an evidence-tiered requirements table
  (each JD requirement scored for importance, evidence, and how well it
  matches the candidate), built in the same evaluation pass with no extra AI
  call. Fit risks are now derived from that table instead of scored
  separately.
- `careerrat doctor` now flags candidate files (profile, targeting, evidence,
  honesty, form defaults) that still carry unedited template content, reporting
  the file, key, and matched marker without printing the candidate's real data.
  A file it could not read is reported as unchecked, never as clean.
- `careerrat export --ats` now prints an ATS parseability score (0-100) with
  fixable issues, such as a missing section heading or unreachable contact
  info, for the submission copy of a tailored resume.
- The annual-cash worksheet now takes a flat weekly or flat monthly amount as
  the base pay, alongside the existing hourly wage. Tips, commission, or cash
  bonuses per shift still layer on top of any one of the three.
- Requirements table from the evaluate verdict shows in the chat verdict card and the This job panel, collapsed by default.
- `careerrat plugins` lists and verifies the bundled plugins for developers,
  and doctor reports them.
- CareerRat now has a sandboxed runtime for bundled plugins: each plugin
  declares exactly what it may read and which hosts it may reach, runs behind
  the existing point-of-need consent gate, and every run is recorded to the
  audit trail. This is internal groundwork only; no bundled plugin changes
  candidate-facing behavior yet.

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- The website's feature cards and how-it-works copy are now shorter, plainer
  sentences, and the docs Quick start leads with the Mac app download, moving
  the npm/CLI path into a For developers subsection.
- The README is now a desktop-first setup guide: download the Mac app, open
  it, pick an engine, and see what the first run asks for. npm, the CLI, and
  build-from-source now live only under a For developers section.
- The docs no longer claim a Codex version floor CareerRat doesn't enforce,
  describe both triggers for the strategy-review nudge (first fire on a
  cleared funnel threshold, re-fire after a cooldown), and list every skill
  under its cluster.
- The vendored career-ops job-source snapshot moved to a newer upstream pin,
  adding five new job-board providers and improving location, pagination, and
  category coverage on several existing ones.
- Routine dependency updates (#272, #280, #283, #288).

### Fixed

- Closed five small correctness gaps found in a QA sweep: a Workday job
  posted on two sites could dedupe into two tracker rows, the Antigravity CLI
  could never be detected, hidden formatting characters could survive into
  submitted resume text, and the `health --help` footer read like an error
  even when nothing was wrong.
- Closed four compensation-parsing bugs found reviewing the v0.17.0 diff:
  ordinary words like TOP or OTE next to a dollar figure no longer misread as
  a foreign currency code, and combined base-plus-tips earnings figures
  compare correctly instead of collapsing to the base salary alone.
- An AI runtime reached through the ACP protocol could report itself ready
  right after the initial handshake, before ever proving it could complete a
  request. It now has to pass the same completion check every other runtime
  does first.
- Every writing skill (tailoring, answering questions, email, LinkedIn,
  interview prep) now carries the same anti-fabrication rules: never claim
  the candidate authored or contributed to something without their own
  evidence backing it, and never invent a keyword that evidence doesn't
  support.
- Fixed a flaky browser QA test that could click before the
  onboarding-to-workspace redirect was decided; developer-facing only, no
  effect on the app itself.
- Fixed runtime-detection tests seeing real CLI tools installed on a
  developer's machine instead of only the isolated test fixtures;
  developer-facing only, no effect on the app itself.

## [0.17.0] - 2026-08-30

### Added

- Candidate setup and Profile now include an annual-cash worksheet for hourly
  and tipped or shift-based compensation. CareerRat keeps the original pay
  inputs while deriving a comparable annual floor for search and evaluation.

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- Search and company discovery now use each candidate's own role families,
  seniority ladder, compensation units, location posture, and source choices
  instead of assuming a salaried software-engineering search.
- Generated remote boards are available across job families when they match the
  candidate's targeting. Custom legacy filters remain intact, while stale
  generated filters migrate or retire as targeting changes.
- Compensation checks compare like with like across annual salaries, hourly and
  tipped wages, employee-owned weekly hours, and explicitly labeled pay ranges.
  Large descriptions and range comparisons stay bounded and linear.

### Fixed

- Public web-search sources now run in hidden browser sessions, so an ordinary
  search no longer opens a stack of visible “Google Chrome for Testing” windows.
  Sources that require the candidate's existing login still open visibly for
  interaction, and the two session types cannot leak into each other's cache.
- Candidate-relative seniority is preserved through source generation, scanning,
  company discovery, persistence, and dashboard display instead of falling back
  to software-specific title assumptions.

## [0.16.8] - 2026-08-29

Data-loss hotfix. An npm-installed CareerRat kept your profile, workspace and
database inside its own package directory, so reinstalling or updating the
package deleted them without a word. Anyone on 0.16.7 or earlier who installed
from npm should update before running anything else.

### Fixed

- An npm install now keeps private data at `~/.careerrat`, never inside the
  installed package. Reinstalling or updating no longer touches it. A git
  checkout is unchanged and still uses `.careerrat/` beside the code, and
  `CAREERRAT_HOME` still wins over both.
- Data left inside a package directory by an older version is detected and
  reported with the exact command to move it. Nothing is moved automatically,
  because the destination may already hold newer data. `careerrat update`
  refuses to run at all while data is stranded there, instead of extracting a
  fresh package over it.
- The AI runtime can read your own files again. Its allowlist was pinned to the
  old top-level layout and separately blocked anything under `.careerrat`, so on
  a new install every read of your profile or workspace was denied. It now
  resolves the same paths the rest of CareerRat does, and still denies internal
  state, the database, and credentials.
- `careerrat update --help` prints usage instead of being silently swallowed,
  and an unrecognized flag is reported rather than ignored.
- A workspace whose only remaining contents are snapshots is recognized as a
  real workspace, so `careerrat restore` still finds its backups when
  `tracker.json` is gone. That is the one case restore exists for.
- The publish-time privacy guard understands the current data layout and refuses
  a package carrying a `.careerrat/` tree, not just the two older top-level
  directory names.

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- `careerrat init` and `careerrat start` print the resolved data root, so where
  your files live is never a guess.
- AGENTS.md states the path-resolution rule once, and every skill points at it.
  Bare `candidate/` and `workspace/` paths in agent instructions are names to
  resolve, not literal locations, and the rule covers the legacy layout, the
  data root, `CAREERRAT_HOME`, and the one segment whose name changes.

## [0.16.7] - 2026-08-29

0.16.6 was tagged but never published: no release assets, no npm publish, no
cask update. Everything listed under 0.16.6 ships here, plus the fixes below.

### Fixed

- Documentation describes the data layout a new install actually gets. Profile
  and workspace files live under `.careerrat/`, not beside the repo's own
  files, and the older top-level layout is called out as what an existing
  install has.
- The workspace visual test pins a ready engine instead of asking the host
  which AI CLIs are installed, so it passes on a machine that has none.

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- Release evidence records an AI runtime's path relative to the home directory
  instead of an absolute one, so a receipt committed to the public repository
  cannot publish the generating machine's account name.
- The live-search evidence generator withholds rows from companies on the
  personal-sentinel list before it counts them, so a public posting that
  happens to match one cannot trip the release-safety guard.

## [0.16.6] - 2026-08-28

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- Configured-board and AI web-search results are requalified after CareerRat captures the canonical job description. Location and office-day rules, compensation floor, seniority, posting age, work eligibility, and the candidate's saved fit bands now use the full posting before a role is saved, and per-company presentation limits apply only after that check. Job cards also recover clearly labeled salary or base-pay ranges from complete postings while leaving bonus, OTE, equity, total-comp, and partial-body ambiguity marked for verification.
- Conditional location policies stay visible instead of being flattened into a misleading city label, and RSS roles no longer repeat “at Company” inside a job card that already shows the company. Search also warns when the candidate already has an active application at the same company.
- Job threads now surface unresolved application answers in the right-side review panel. The candidate chooses **Answer**, writes the response in the normal composer, and CareerRat saves it against the exact application question before rebuilding the packet.
- Once the packet is ready, the same review panel explains supervised form preparation, offers the existing opt-in permission in place, and resumes only the matching paused application mission. CareerRat may fill confirmed fields and advance safe form steps, but the candidate always reviews and presses the final Submit control.
- Claude Code and OpenAI Codex remain the only supported product runtime choices. Both use the same CareerRat-owned workflows, skills, and durable state through direct installed-CLI adapters; v0.16.6 does not silently promote or fall back to another detected CLI.
- First-run setup presents CareerRat AI as an icon-and-label row matching the other runtime choices, instead of a bare text label, so the options read as one consistent list.
- Workspace, job, and research choices now share one durable click-or-type contract. Finite job, recruiter-thread, and company ambiguities render equal neutral choices that act on exact saved records without guessing or exposing internal IDs.
- Activity shows the twelve most recent steps instead of growing without a bound. The complete audit history remains local and durable.

### Fixed

- AI web search no longer stops at the old two-minute runtime limit and reports a misleading structured-output error. Claude Code and Codex now share an explicit thirty-minute per-prompt bound, and real runtime failures stop immediately instead of repeating the entire search as a schema retry.
- Long searches keep their sourcing run alive while CareerRat reads and saves full job descriptions, so a completed model search cannot be marked failed during post-search capture.
- Paul and the durable chat history show a plain-English retry message instead of model schemas, provider output, runtime codes, or parser details when AI search fails.
- Yes/No buttons appear only for genuinely binary questions. Either-or questions stay as normal text responses, while binary questions with a short lead-in still get buttons.
- Packet lineage recognizes unanswered question IDs as live review state instead of rebuilding a valid reviewable packet forever. A confirmed final answer resumes the owning paused mission instead of starting an unrelated preparation action.
- Saved North American home locations can answer the corresponding location screen deterministically, while voluntary demographic and self-identification answers remain explicit, local, and never inferred.
- Onboarding no longer advances to the next topic while a plain question with a short safety clarification is still waiting for the candidate's answer.
- First, manual, and AI searches now share one durable worker owner for progress, cancellation, settlement, clean shutdown, and restart recovery. AI search resumes its frozen prompts and provider plan instead of being orphaned by a route-local controller.
- Recording an application as Applied resolves its durable Submit gate and completes the owning mission in the same transaction, so a finished application cannot leave a ghost **Review & submit** action.
- Common AI, communication-draft, application-preparation, and board-discovery failures now explain what happened and what to do next in plain English.

### Verification

- Promotion requires one clean source revision to pass the repository and web suites, production web/docs/website builds, Biome, Qlty, Knip, placeholder and dependency checks, real Chromium UI and supervised application preparation, and the exact Claude Code/Codex hospitality and engineering native-search matrix with every emitted role manually reviewed.
- The tagged release workflow must then build and verify the signed, notarized, and stapled Mac app and updater feed, prove a real native update from the previous public version, and complete unsigned Windows packaging QA. A public Windows installer remains conditional on trusted SignPath Foundation signing and is not a macOS release blocker.

## [0.16.5] - 2026-08-27

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- Guided AI installation now shows trusted setup phases and recovery actions instead of streaming npm, shell, authentication, path, or stack output into the app.
- Browser setup uses plain product language and an in-app recovery action instead of provider, extension, Playwright, or CLI instructions.
- Expanded diagnostics explain that private raw details are hidden. They never render database errors, local paths, credentials, stack frames, parser text, or provider responses.

### Fixed

- Search translates skipped and failed lanes into candidate-facing states, removes unknown internal reason codes, and protects the no-lane summary and progress paths from raw backend copy.
- Browser-workflow cards derive their result message from the typed workflow state instead of displaying a persisted exception or backend summary.

### Release verification

- The repository suite passed 3,857 tests with 15 intentional skips and no failures. The full web suite passed all 776 tests, the combined candidate-error regression set passed 278 focused UI tests, and the browser/session suite passed all 50 tests. Web, website, docs, and desktop staging builds passed; lint completed without errors; placeholder lint, knip, actionlint, package inspection, dependency audit, and `git diff --check` passed.
- Protected PRs #235, #236, and #238 merged without changing branch protection. The signed `v0.16.5` tag points to the exact `main` promotion merge, and the public GitHub release contains the signed, notarized, and stapled DMG, signed updater ZIP, `latest-mac.yml`, and SPDX SBOM.
- The release pipeline passed Apple signing, notarization, stapling, Gatekeeper, packaged launch, Windows unsigned installer QA, and a native signed 0.16.4-to-0.16.5 update. `careerrat@latest`, the Homebrew cask, and careerrat.com are live at 0.16.5; the installed app reports 0.16.5 and its own update check reports current.

## [0.16.4] - 2026-08-26

### Added

- Signed Mac releases now update inside CareerRat. The app checks the atomic DMG, updater ZIP, and `latest-mac.yml` release feed, shows download progress, and waits for an explicit **Restart and install** before closing local services and applying the update.
- A one-time, non-modal GitHub star card can appear after the first successful search with matches. It never interrupts setup, empty searches, failed searches, or browser-only use.

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- Recoverable failures now explain what happened in plain English and tell the candidate exactly what to do next. Raw database paths, parser text, provider output, HTTP bookkeeping, and process details stay in logs instead of the interface.
- Location filtering now reads the captured job description, not just the board label. A listing marked Remote is rejected when its body requires too many office days or conflicts with the candidate's remote, hybrid, onsite, or commute limits.
- Search completion distinguishes new matches from matches already saved, so a dedupe-only refresh cannot look like an empty search.

### Fixed

- Profile setup accepts a normal no-relocation answer and saves every independently valid section when another section needs a retry.
- Onboarding no longer starts a duplicate Paul turn when a question ends with examples such as “For example” or “For instance.”
- Job capture now preserves the listing as its source while following a validated embedded application URL for supervised form filling.
- Failed packet loads, deep-ingest loads, discovery decisions, and discovery completion can be retried from the failure itself, and a successful retry clears the stale alert.
- Windows update notices now explain that no signed public installer is available yet and link to the current Windows release status instead of advertising a nonexistent download.

### Release verification

- The repository suite passed 3,856 tests with 15 intentional skips and zero failures after the recovery, locality, onboarding, application-link, and release-gate fixes. The web suite passed all 761 tests.
- A fresh Codex-backed desktop run completed resume intake, saved a remote-US and New York City hybrid profile with a two-day office limit, searched 358 listings across five sources, and retained four body-verified matches without admitting a five-day-office listing.
- The real-browser application harness passed all 11 Chromium scenarios, including résumé upload, native selects, Greenhouse and Ashby comboboxes, multistep forms, failure handoff, and prepare-only mode. The final Submit control was never clicked.
- Protected PRs #232, #233, and #234 merged without changing branch protection. The signed `v0.16.4` tag points to the exact `main` promotion merge, and the public GitHub release contains the notarized DMG, signed updater ZIP, `latest-mac.yml`, and SPDX SBOM.
- The release pipeline passed Apple signing, notarization, stapling, Gatekeeper, packaged launch, and a native signed 0.16.3-to-0.16.4 update. `careerrat@latest`, the Homebrew cask, and careerrat.com are live at 0.16.4; the installed app reports 0.16.4 and its own update check reports current.

## [0.16.3] - 2026-08-26

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- Paul now uses ordinary language for candidate-facing setup and replaces the abstract priority prompt with “What would make one job worth applying to before another?” plus concrete examples.
- Completing first run opens Search with an explicit running, matches-found, retry, or start state. The early location-aware search and the final targeting snapshot now resolve as one durable handoff instead of leaving a new user to guess where to go.
- Claude Code and OpenAI Codex remain the two first-class product choices. Both run the same CareerRat-owned workflows and durable threads through direct adapters without fallback, silent provider switching, or copy that presents one as the better engine.
- Profile now includes a local-only **Application defaults** editor for voluntary demographic and self-identification questions. They stay blank by default, or the candidate can choose the form's decline option when available; existing exact answers remain hidden and never enter Paul's context.
- First run now pauses at that local-only Application defaults choice when setup is otherwise complete and no choice has been confirmed. Saving either option hands off to the workspace and does not ask again on reload.

### Fixed

- Search title matching no longer promotes adjacent roles because a target phrase appears only in the job-description body. Locality filtering keeps home-country remote work and New York City local work while excluding foreign remote and unrelated local roles.
- Supervised application preparation recovers live Greenhouse typeaheads, waits for asynchronous choices to commit, fills safe confirmed fields, and uploads the generated résumé. Voluntary demographic answers are never inferred and use only the saved local Application defaults policy or an explicitly saved exact answer; CAPTCHAs and the final Submit control stay with the candidate.
- Screening answers now preserve multiline and semicolon-separated text, regenerated prompts cannot accept stale answer IDs, and manager/individual-contributor equivalence is applied before broader title matching.

### Release verification

- The release-candidate repository suite passed 3,848 tests with 15 intentional skips; the web suite passed all 712 tests. Web, website, docs, and desktop production builds passed, desktop smoke returned `SMOKE OK`, lint completed with no errors, knip and placeholder lint passed, and `git diff --check` is clean.
- A fresh desktop flow opened Search after setup and completed a locality-constrained search for home-country remote and New York City local roles. The successful result saved the full job description and a clean browser session reported zero errors and warnings.
- A real public Greenhouse form filled 22 fields and attached one résumé with zero unresolved fields. The CAPTCHA was the sole blocker, Submit stayed untouched, and the application remained at Reviewed Hold with `submitted_at` and `applied_at` null.
- A completed first-run setup with no confirmed voluntary-form policy showed only the local Application defaults dialog before any runtime or chat setup. Live passes covered both choices: **Leave them blank** saved the disabled blank policy, while **Choose decline when available** saved `enabled: true`, `default_action: decline_when_available`, a fresh `confirmed_at`, and `answers: {}`. Each handed off to the workspace, stayed dismissed after reload, and the current browser console reported zero errors and warnings.
- A fresh Codex-backed desktop intake rendered Paul's revised priority question in plain English with concrete examples, exposed clickable Yes/No answers for the preceding binary question, restored the conversation after reload, and reported zero current-context console errors or warnings.

## [0.16.2] - 2026-08-25

### Added

- A Mac with no supported AI tool now gets a plain-English Claude setup path inside CareerRat. It explains the paid-plan requirement, links to Scott's disclosed Claude referral, runs Anthropic's official native installer in an in-app progress console, walks the user through browser sign-in, and checks automatically until Claude Code is ready.

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- Empty first run now recommends one beginner path instead of showing a zero-runtime warning, a disabled interview action, and duplicate install cards. Codex remains available under “I already use another AI tool.”

### Fixed

- An installed but signed-out Claude Code or Codex can start sign-in directly from the engine picker instead of sending the user into Settings.
- The guided installer action keeps readable light text over its dark fill across the shared first-run button styles.

### Release verification

- The fixed macOS setup launcher runs one fixed official install command with `shell:false`, streams redacted progress into CareerRat, propagates launch and exit failures, and never accepts user-authored shell input. Unsupported, already-installed, non-desktop, and non-macOS requests fail closed.
- Focused UI, controller, route, and process-boundary tests pass. The full repository and web suites, production build, and changed-file lint pass.
- Real browser QA at the desktop layout covered the beginner screen, the collapsed Codex path, the in-app installer console, and the successful recheck transition into a ready Claude engine.

## [0.16.1] - 2026-08-25

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- Removed the website's redundant runtime-marketing sentence, restored calmer vertical spacing between sections, and updated the public docs with the completed v0.16.0 release state.

### Fixed

- The hosted-access email field and send action now share one bottom edge instead of rendering at mismatched heights.

## [0.16.0] - 2026-08-25

Release status: v0.16.0 is published. Protected PRs #217 and #218 merged, the
signed v0.16.0 tag points to the exact promotion merge on `main`, and the
signed, notarized, and stapled macOS release is public with its SBOM.
`careerrat@latest` is 0.16.0 and careerrat.com is running the production release.

### Added

- Claude Code and Codex are the only supported v0.16 product runtime choices. CareerRat invokes either installed CLI directly through an app-owned adapter, uses the same workflows and durable state for both, and never falls back to another provider. Other detected CLIs remain diagnostic until they pass the full product boundary and packaged acceptance matrix.
- Job search now combines deterministic job boards with bounded AI discovery, saves full job descriptions and source receipts, respects country-wide remote and New York City hybrid targeting, and reconciles overlapping results into one durable job.
- The desktop and website include the new CareerRat wordmark, favicon, and social sharing image. The Windows x64 installer passes build, install, launch, export, and uninstall QA; a public signed Windows asset remains blocked because SignPath Foundation signing requires project reputation CareerRat does not yet have.

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- The chat-first shell is now the sole product path. It uses compact activity, natural assistant bubbles, focused right-side editing, restrained confirmation controls, app-shaped menus, and a fixed desktop-first layout that can still maximize or enter full screen.
- CareerRat chooses runtimes by verified capabilities instead of provider names. Runtime definitions now separate technical adapter support from explicit product acceptance, so a detected binary or successful handshake cannot silently advertise incomplete workflows.
- Onboarding starts the first useful search as soon as targeting is ready, keeps one durable conversation, opens Deep ingest as its own resumable thread, and speaks to candidates in plain English throughout.
- Selected navigation, rows, tabs, providers, filters, switches, and checkboxes now share one neutral dark-gray fill. Ink remains a text and outline color, selection has no persistent accent glow, and keyboard focus remains visible.
- Board discovery now returns one validated review object and renders one compact source summary with a dedicated review window instead of a Markdown table, bookkeeping ledger, and a wall of inline actions.

### Fixed

- Reloading a saved conversation no longer exposes internal `careerrat:confirm` protocol blocks. Valid confirmations are rebuilt as normal controls, while malformed or stale protocol text stays hidden.
- Repeated search requests, progress receipts, stale running cards, and activity links now collapse into one current search result instead of filling the transcript.
- Onboarding turn scheduling no longer starts a second agent turn when the current reply already asks the next question, including questions followed by response instructions. Completed homes repair exact, prefaced, and prematurely stacked prompt repeats before rendering, while preserving distinct questions and answered turns. A résumé location no longer silently chooses remote, hybrid, or on-site preferences.
- Parallel deterministic and AI search lanes now reconcile in one transaction, stale workers cannot overwrite newer source configuration or completion state, hydration is bounded and cancellable, and search no longer re-probes every installed CLI on each click.
- Distinct requisitions with the same company and title now survive when their URL, provider requisition ID, or location differs; exact URL and requisition duplicates still collapse once.
- Evaluation fields reject drafting residue and self-corrections before persistence, retry once with either supported runtime, and fall back to manual review. Generic job capture now prefers structured JobPosting descriptions so full compensation and JD copy remain without source-site navigation or footer noise.
- Supervised application automation now accepts only a validated application entry point, re-checks every redirect by full origin before filling or uploading, preserves manual review after automation consent is withdrawn, and still never presses the final Submit button.
- Every editable permission switch now atomically updates its required provider scopes and consent, with the exact covered services shown in Settings, so a switch cannot appear on while the selected workflow remains blocked.
- Provider selection, routing, and persistence now require the complete accepted capability contract. Unsupported ACP adapters cannot become selectable through handshake evidence or a single support flag.
- Installed-runtime cancellation escalates from TERM to KILL on a bounded deadline, force-settles uncooperative children, and uses the same cleanup path for direct and ACP calls without leaving the request hanging.

### Release verification

- A fresh signed package passed new-candidate and returning-candidate onboarding, durable restart, Claude Code and Codex selection, runtime errors, forced cancellation, and process-cleanup QA without switching providers.
- A real coordinated search returned two live US-remote roles, retained New York City travel context, rejected foreign and non-NYC local results, preserved distinct requisitions, saved local JD evidence, and labeled both partial descriptions in the Jobs list.
- Source research renders one compact review card and decision window. Historical raw tables recover into that UI, while malformed output fails closed to a clear retry message.
- Supervised application QA filled and uploaded through a real three-step form, clicked only the two verified Next controls, and stopped on `Submit application` with `prepareOnly=true` and `submitClicked=false`.
- The full repository suite passed 3,737 tests with 15 intentional skips, the web suite passed 611 tests, and lint, Knip, builds, docs, website, security audit, workflow lint, signing, and package verification passed. Protected PRs #217 and #218 merged, the signed v0.16.0 tag points to `main`, the GitHub release and production website are live, and `careerrat@latest` is 0.16.0.
- The `codeswhat/tap/careerrat` Homebrew cask was updated to 0.16.0 and passed an in-place upgrade. `/Applications/CareerRat.app` reports version 0.16.0, passes Gatekeeper, and passed launch and visual inspection.

## [0.15.0] - 2026-08-24

### Added

- The complete chat-first handoff now ships as the only product shell, with first-class Deep ingest, durable job conversations, resumable missions, mock interviews, archive history, and whole-section profile editing.
- Installed AI engines are detected and presented in one in-app picker. Claude Code runs the full task-tool and research workflow, Codex runs isolated chat and drafting, and other detected CLIs stay visible until their runtime boundary is verified.
- Browser-backed mail, message, relationship, LinkedIn, and ATS-status workflows now share retained supervised sessions with explicit two-factor, CAPTCHA, retry, and final-submit handoffs.
- The public website has been rebuilt in the new visual system with the selected `CR.` website favicon, while the desktop app uses the stacked Career/Rat wordmark icon.

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- Candidate location policy now distinguishes worldwide remote, country-scoped remote, and local hybrid or on-site markets end to end across onboarding, discovery, prompts, scanning, settings, and generated agent context.
- Search selections collapse into one "Apply to N jobs" action. Application preparation fills supported fields in the supervised browser and always returns to a compact user submit gate.
- CareerRat now opens at 1280 by 860 but remains resizable, maximizable, and full-screen capable down to its 1100 by 680 minimum.

### Fixed

- Mission pause requests now stop before the next step is claimed, including when an installed CLI call finishes at the same time as the pause request.
- Optional blank application fields no longer inflate the answered-question count or force current packets to regenerate forever.
- Pipeline rows use user-facing review states and typed status copy instead of internal notes, tracked-row counts match what the list shows, location confirmation heals correctly, and duplicate artifact paths collapse to one Files card.
- The sidebar uses ink only for the active conversation, chat replies use neutral bubbles, Deep ingest uses the corrected pickaxe treatment, and the selected navigation no longer carries a glow or focus surround.

## [0.14.0] - 2026-08-24

### Added

- CareerRat now opens into a chat-first desktop workspace. The main conversation stays central, selected work fills the context panel, and Search, Pipeline, Files, People, and Schedule remain one click away without returning to the retired page-based dashboard.
- Job, recruiter, and research conversations are durable threads that survive navigation and restart. Multi-job work runs as a resumable mission, Deep ingest has its own thread and grounded review flow, and mock interviews stay attached to the job that prompted them.
- The complete bundled skill catalog now ships with the desktop app and runs through visible conversations, including sourcing, evaluation, tailoring, application preparation, communications, research, interview work, and outcome learning.

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- Résumé-first onboarding is conversational: drop a résumé or start talking, watch the candidate profile fill in beside the conversation, and open a focused section editor only when something needs correction.
- Supervised application automation can inspect a form, prepare role-specific artifacts, and fill confirmed fields. It always stops before the final Submit action so the candidate reviews and submits the application.

## [0.13.0] - 2026-08-23

### Added

- Four new job sources: Job Bank Canada, MyCareersFuture Singapore, Senjob for Senegal, and Yourator for Taiwan. CareerRat now implements all 77 public providers in its pinned source snapshot, and the doctor command derives its provider count from the manifest so the number can never go stale again (#200).
- Job descriptions for Greenhouse, Recruitee, and SmartRecruiters listings now load from each posting's detail endpoint during a sweep, so triage sees real posting text instead of an empty body (#199).

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- The vendored job-source providers rolled forward to the latest upstream snapshot: Lever listings with multiple locations no longer appear once per location, Ashby fetches retry and detect remote roles, accented characters like the é in Montréal now decode correctly in titles and locations across several sources, EchoJobs is retired upstream, and eight providers pace their requests more politely (#199).
- Lever job text now comes from the provider's own plain-description field, and structured salary ranges from Ashby, Manfred, and Welcome to the Jungle are recovered into the comp field, where they were silently dropped before (#199).

### Fixed

- The chat ask bar is visible again on phone-sized screens instead of rendering below the fold, reserves the right amount of space on tall desktop windows, and fades page content behind it without covering open panels (#198).
- The calendar's This Week number now always matches the agenda list below it, including weeks with more events than the list can hold and events that land on weekends (#198).
- Saving evidence claims now actually validates them against the schema; a wiring gap had made that check a silent no-op (#197).
- Machine-generated searches no longer fall back to a default job title when none can be derived from your profile, and any stored searches created by that old fallback are reconciled away (#197).
- Duplicate-company detection now ignores legal suffixes like Inc and GmbH, education only appears in tailored resumes when you opt in, the dashboard picks up tracker changes live without a manual refresh, and the Mac app follows normal macOS behavior when its last window closes (#197).

### Security

- Every outbound request a job sweep makes now goes through the private-network guard: redirects re-check DNS on every hop, lookups are bound to the request deadline, seven major ATS providers that still used older unguarded fetch paths now route through the guarded adapters, RSS feeds gained the same guard plus a deadline, and Consider's session handshake is guarded too (#199).

## [0.12.2] - 2026-08-22

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- careerrat.com now leads with the chat: the whole page describes CareerRat as a free Mac app you talk to, with the AI underneath framed as "bring your own AI" instead of CLI plumbing. The engine section shows a Settings-style card instead of a fake terminal, the privacy section says "Everything lives on your Mac" instead of "self-host it", and the npm command left the hero for the install section. The app screenshots now sit in a flat framed window with the site's chrome dots so they no longer blend into the page background (#194).

## [0.12.1] - 2026-08-22

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- careerrat.com now presents CareerRat as a Mac app first: the hero's main action is downloading the signed app, the walkthrough starts at "Download and open it", and the install section leads with the app and Homebrew. The npm path stays on the page as the way in for every other platform (#191).
- The README and the docs now lead with the signed Mac app: download it from the latest release or install with Homebrew, with npm kept as the path for every other platform. The install guide spells out what each path needs (an AI CLI either way; Node.js only for npm) and how the Mac app stays current (#190).

## [0.12.0] - 2026-08-22

### Added

- When a job's evaluation lands at "review" with named fit risks, you can now click "Coach me on this fit" to get a plan for closing the gaps. Each gap gets either a suggested addition to your evidence, drawn only from things you have actually told CareerRat, or a plain "no honest way to close this one yet". Confirming a suggestion saves it through the same checks as any other evidence, and you can then re-evaluate the job to see if it changed your fit. Nothing runs unless you click, and CareerRat never invents experience for you (#160).
- Every published release now includes a software bill of materials, a standard SPDX file listing exactly which packages and versions CareerRat is built from, attached as `careerrat-<version>-sbom.spdx.json`. Security tools can read it to check a release against known vulnerabilities without installing anything (#154).
- A new quality check exercises every AI-produced verdict shape end to end: it runs the real evaluate-job, coach-gaps, search triage, and company-health prompts against a fictional demo candidate through your installed AI CLI and verifies each reply comes back in exactly the structure the app expects. Malformed AI output gets caught by a script run instead of by a real job seeker mid-search (#172).
- Publishing a desktop release is now a single tag push. CI builds, signs, notarizes, and staples the app, uploads the installer to the GitHub release, and publishes the release once the installer is confirmed present. The Homebrew tap then picks up the published release on its own, so no manual step remains between tagging a version and users being able to download or `brew install` it (#150, #151, #152).

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- The two release-pipeline steps that only talk to GitHub now run with all other outbound network access blocked, so a compromised dependency in those steps could not send anything anywhere else. The build step keeps monitoring-only mode for now because Apple's notarization service uses rotating delivery hosts that a fixed blocklist would break (#155).
- Routine background steps, like classifying a reply or filling in a company domain, now ask your installed Claude CLI for its smaller, faster model instead of the full-size one, the same cost saving API users already had. Other installed CLIs are left on their own default model, because the model names CareerRat knows are Claude's (#163).
- AI web search now knows which companies you have blocked, put on cooldown, or recently been rejected by, so it stops proposing roles you cannot act on. Skill-driven search runs also hand each job evaluation a shared digest of your targeting and profile instead of re-reading the same files for every job (#163).
- Every check that builds, tests, scans, or publishes CareerRat now runs with outbound network access blocked except for that step's own known destinations, extending #155's protection from two release steps to the whole pipeline. A compromised dependency inside any of those steps could no longer send anything anywhere unexpected. The one exception is the website security scan, which by design crawls the live site and keeps monitoring-only mode (#170).

- The chat activity lines now appear no matter how your AI is connected. They previously only worked with a direct API key or managed connection; the most common setup, your installed Claude CLI, got its answer in one silent piece at the end. Chat turns on that route now stream each step live as it happens (#175).
- While CareerRat works on something you asked for in chat, each step now shows as a small activity line with an icon, a plain-language label like "Reading files: resume.pdf" or "Searching the web", and a spinner that settles when the step finishes. The assistant also stops announcing those steps in prose, since you can already see them happen; it speaks up for questions, findings, and results instead (#171).

### Fixed

- The packet gate now enforces your excluded-companies list and cut signals itself, before asking the AI anything. A company on your excluded list is cut outright without an AI call, and a job matching one of your cut signals is held for your review instead of trusting the AI not to wave it through (#184).
- Resuming an interrupted apply session now re-checks the saved verdict and packet on the server before the browser is driven. Previously a resumed session trusted the request's own word that those checks had passed (#184).
- AI-drafted reply messages now go through the same private-pay and unfinished-placeholder checks as handoff drafts before being saved, and the handoff check itself now also catches phrased-out salary disclosures like "my current salary is", not just the literal field name (#184).
- Salary-expectation answers on application forms now state your target salary instead of your private walk-away minimum. If you have not set a target, the question comes back marked for you rather than guessing (#184).
- Approving a proposed job source no longer crashes when it also records the company's application system: the two database writes were fighting over the same connection. They now commit together as one change (#183).
- Edits to your profile, targeting, evidence, and application limits now show up in the tracker file immediately when a workspace has one, instead of waiting for some later unrelated write to refresh it. A workspace that never uses the tracker file stays without one (#183).
- When a change saves to the database but the tracker file fails to refresh afterwards, the error now says exactly that, instead of looking like the save itself failed. Retrying blindly after that message would have written the change twice (#183).
- A tracked job saved without a role title no longer breaks outcome analytics for the whole workspace. One such row used to make every later status change crash (#183).
- One broken job-board provider can no longer take down the whole provider registry. Each of the roughly 80 bundled providers now loads on its own; a bad one is skipped and recorded, and every other source keeps working (#182).
- The documented setup path for browser automation actually works now. The permission check has always required automation's "advanced" mode, but no CLI command could turn it on, so following the written recipe left every capability stuck off. `careerrat automation mode advanced --write` now exists, and the docs walk through it first (#182).
- An interview story citing evidence that is not on record is now rejected even when your evidence file is empty. Before, an empty evidence bank switched that check off entirely, which is exactly when an invented citation is most likely (#182).
- Re-adding a company to your exclusion list no longer duplicates it when the existing entry carries an inline comment (#182).
- The guard that keeps CareerRat's web fetches away from private and internal addresses now catches every textual disguise of an internal IPv4 address inside an IPv6 one (mapped, NAT64, and 6to4 forms). The old check looked for a spelling Node's URL parser never actually produces, so it could not fire at all (#181).
- The updater's safety check that keeps a release archive from ever writing into your private candidate or workspace folders now matches those folder names case-insensitively and sees through path tricks, closing a bypass on the case-insensitive filesystems Macs and Windows machines actually use (#181).
- The checks that verify AI answers now enforce the size limits they always claimed to: an evaluation that comes back with too many fit reasons, or an over-long summary, gets rejected and retried instead of slipping through. Limits on your own saved tracker notes were dropped entirely rather than enforced, since your notes are yours and were never restricted when you wrote them (#174).
- The AI-powered job search now sees the keep and cut signals from your targeting file. It was only reading signals written inside individual role buckets, a place the standard setup never puts them, so searches ran without the "more like this, never that" guidance you had actually written down (#166).
- Reloading the page no longer clears your last Ask answer from the screen. The answer and its follow-up buttons come back exactly as they were, because the conversation was always saved; only the screen forgot it. An answer that was still being worked on, or that failed, is not replayed (#159).
- The workspace chat no longer offers "Enrich my profile". That action never had an implementation behind it, so choosing it could only fail with an error. A new automated check now guarantees every action the chat offers actually works, so a dead menu item like this cannot ship again (#153).

## [0.11.0] - 2026-08-20

### Added

- Settings can now test an AI key you already saved, not just one you're typing in for the first time. If you're on CareerRat's managed connection it confirms that instead (#141).
- Multi-step application forms now work on any site, not just LinkedIn Easy Apply. CareerRat walks the wizard one step at a time and confirms it actually moved forward before continuing, and a single-page form still just fills and stops. Two safety rails came with it: it will not follow a "Continue with LinkedIn" style sign-in button off the application, and it stops outright if a click takes the browser to a different site. Submit is still always yours to press, and a job is only recorded as Applied after CareerRat sees the confirmation page (#129).

### Fixed

- Reloading the page partway through search-source setup no longer sends you back to the start. CareerRat picks the conversation back up where it was, since the work was never lost, only the screen's memory of it (#141).
- When CareerRat declines to approve a company proposal for a real reason, you now see that reason instead of "Something went wrong, failed to fetch." A business rule was reading like a network outage (#127).
- A strategy review card no longer collapses and loses your other pending recommendations when the app's internal credential goes stale mid-review. There is a retry, and the card keeps its state (#127).
- Accepting or rejecting a company during onboarding no longer fails silently. If the save doesn't go through, the reason now appears on that row, and an accepted company that can't be saved to your tracked list tells you so and what to do (#128, #140).
- Application forms that use custom dropdowns (the kind that filter as you type, rather than a plain select box) now get filled correctly. Two things were wrong: a field with no value set would click whichever option happened to be first in the list instead of leaving the field for you, and a type-to-filter box could report success just from the text CareerRat had typed into it, without an option actually being selected (#112).
- CareerRat no longer tells you the Chrome extension can drive an automatic apply. It cannot, and now it says so, and points you at `careerrat automation status` to see which providers can (#108).
- Activity log entries you give your own ID to are no longer silently dropped when they look like an entry that already exists. Setting your own ID is how you say "this one is different," and that is now respected. Entries without an ID still collapse duplicates the way they did (#118).
- Strategy-review learning entries with a timestamp in the heading parse correctly again, instead of splitting the time in half and feeding a mangled title into the review (#118).
- Ask now recognizes compensation questions more reliably instead of falling back to a general answer (#116).
- The desktop update check no longer races with app startup (#110).

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- Em dashes are out of CareerRat's own copy, across the CLI, the app, and the settings screens (#119, #120, #121).
- The `careerrat` version, the desktop app version, and the changelog can no longer drift apart from each other unnoticed (#113).
- Released version tags are now protected against deletion and rewriting, so a published release can't quietly change out from under anyone who already downloaded it (#126).
- Internal cleanup: about 1,200 lines of code with no caller were removed, including a dozen unused client functions and four dead dashboard builders, and the automated dead-code gate dropped from 170 allowed findings to 30 (#130, #131, #132, #133, #135, #142, #145).
- The marketing site and the docs are now built by CI on every change. A TypeScript upgrade had broken the docs build and nothing in the repo was checking it (#144).
- Opening the database is no longer vulnerable to a "database is locked" error when the CLI and the app touch it at the same moment. CareerRat sets its retry window as the very first thing it does on a connection, rather than after two other setup steps that could contend (#136, #139).

## [0.10.0] - 2026-08-19

### Added

- The desktop app now checks GitHub's public release list once a day and shows an in-app notice when a newer version of CareerRat is available. It never downloads or installs anything on its own, it just tells you a new version exists and points you to it. You can turn the check off entirely from Settings. No candidate data is sent as part of this check (#99).
- The onboarding "checking this computer" step now has a small animated loading screen instead of a static message, with a reduced-motion fallback for anyone who has that system preference set (#100).
- The README now links directly to the signed, notarized macOS download so Mac users don't have to hunt for it (#101).

### Fixed

- A broken test on main is fixed, and the test now checks the shape of a dependency pin instead of one exact version, so routine dependency bumps stop breaking it (#102).

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- The release process now uploads the notarized desktop dmg to the GitHub release itself, and a release that publishes without one is now caught and flagged instead of shipping quietly incomplete (#101).
- Roadmap notes were corrected after the v0.9.0 handoff to reflect what actually landed (#103).
- Routine dependency bumps (#75, #76).

## [0.9.0] - 2026-08-18

### Added

- Applying to a job is now a supervised, in-app workflow end to end: Ask and the job drawer connect to a real browser executor (first behind a session-browser seam, then a bundled Playwright fallback with no separate install) that captures Greenhouse and Ashby application questions, lets you paste, save, rebuild, and retry answers for sites without a public question schema, fills confirmed fields, attaches your generated documents, and advances multi-step flows like LinkedIn Easy Apply. Submit always stays under your control, and CareerRat only records an application as Applied after it sees confirmation-page evidence (#70, #71).
- Ask can now answer application and screening questions on request, grounding every answer in your saved profile, evidence, and honesty settings, and asking you to confirm before it reuses an answer as a default for future applications (#57).
- Ask gained native company research: "research Acme," "market comp for a nurse in Denver," and "is Acme a safe place to land" now run company research, comp benchmarking, and health/risk checks directly in the workspace, with fresh results reused instead of re-run when they're still current, and fuzzy company-name matching that asks for clarification instead of guessing (#58).
- "Review my strategy" now runs directly in Ask: it reassembles your funnel and targeting data, drafts findings and specific recommendations, and lets you approve each recommendation individually before anything changes. It still works without an AI connection configured, just with a smaller reasoning step (#59).
- Ask can capture quick notes on a communication thread ("add a note to the Acme thread: recruiter wants Tuesday") and prepare a pre-filled reply for you to review and send yourself through your own mail client, since a fully automated send inside the browser wasn't ready to ship safely this round (#60).
- Ask can now explain your current settings in plain language and apply targeted changes from a sentence, like "set my comp floor to $150k" or "exclude Acme from my search," without opening a separate settings screen (#61).
- Ask can prepare a redacted bug report from your most recent error for you to review before anything is filed. Candidate name, email, phone, location, and any tracked company or role names are scrubbed before the draft is ever shown (#62).
- The Calendar page now shows real per-provider connection status (Ready / Needs setup / Off) and a history of confirmed calendar writes, replacing a placeholder that always said "Consent gated." Export links (.ics, Google, Outlook) now say plainly that they only create an event in your own calendar app and touch nothing else (#63).
- Ask can record a recruiter or hiring-contact lead you found yourself ("I found a recruiter at Acme on LinkedIn, named Jordan Lee") directly into Network, no extra consent needed since you did the finding. Live browsing for new leads stays on the guided workflow (#64).
- Ask can check application status across connected job portals on request ("check my status") and record a status update you paste in from a portal message ("Greenhouse says phone screen scheduled for Acme"), always showing which platforms you've allowed it to read (#65).
- Ask can check for new recruiter email on request ("any new recruiter emails?"), showing each mail source's real read state (Apple Mail locally, or your explicit consent status for Gmail/Outlook) and a count of threads waiting on a reply (#66).
- Ask can check for new LinkedIn and Wellfound messages the same way, with a count of LinkedIn threads specifically waiting on a reply (#69).
- Ask can now stage suggested edits to your LinkedIn profile and let you approve or reject each one individually from a before/after card. Nothing is ever written back to LinkedIn from the app; approving a suggestion only marks it ready (#68).
- The website (careerrat.com and the docs) now has privacy-respecting, cookieless analytics so the team can see aggregate traffic without tracking individuals; no personal or candidate data is involved (#82).

### Fixed

- The "N jobs found" listing-page check on a job page no longer slows down on a long run of digits. It reads each run once.

### Changed

- Job intake in the packaged app is more robust: a pasted or attached job no longer loses context partway through evaluation (#52).
- The "go deeper" nudge that appears while researching a job now docks in a fixed row above the chat input instead of floating as a separate overlay, so it can no longer get hidden behind the chat bar on some screen sizes (#83).
- The apply automation code was restructured into clearly separated pieces (business logic, browser-driver adapter, and executor selection) ahead of adding the Playwright-based executor, with no change in behavior (#70).
- README and project docs were reorganized to a clearer, more standard structure (badges, quick start, features, roadmap, community links), and the privacy claims in the README were narrowed to describe only what actually leaves your machine (#79, related docs cleanup).
- Project quality and security tooling was overhauled: dependency and CI action versions are now pinned for supply-chain safety, new automated linting/formatting/dead-code checks run in CI, commit messages are checked automatically, and an optional second-opinion automated code review can be requested on a pull request via a label. A weekly passive security scan of careerrat.com was also added. These are developer-facing changes with no effect on how CareerRat behaves for a job seeker (#72, #78, #80, #96, plus related chore/CI cleanup commits).

### Fixed

- Fixed a server crash: naming a sourced job something like "Constructor" (matching a built-in JavaScript object property name) could crash the whole app when it tried to look up that company's logo. Company names are now looked up safely, and the app no longer goes down if any single request handler throws an unexpected error (#89).
- Fixed a bug where re-checking a job you'd already evaluated could leave the job's stage and fit score contradicting each other (for example, showing "Reviewed Hold" next to a fit result that should have meant "Cut"). Both are now always updated together (#85).
- Fixed embedded research chat sessions (company research, comp, health, and discovery) silently failing to load their instructions when using an installed Claude CLI, which caused them to skip saving results to your workspace even though they appeared to run normally (#84).
- Fixed research chat turns that do live web searches timing out too aggressively; they now get a longer allowance while routine one-shot requests keep the original limit (#92).
- Fixed asking to "discover more companies" while a previous batch was still waiting on your review creating a duplicate batch instead of reopening the existing one (#91).
- Fixed the discover-companies and research-boards workflows so their write steps only run through the guided CLI flow, not accidentally during a live chat session (#93).

### Security

- All GitHub Actions workflow references are now pinned to exact commit SHAs (rather than movable version tags), closing a supply-chain gap that was sharpest in the npm publishing workflow (#72).
- Added automated secret scanning, static analysis, and dependency review to CI, plus a weekly passive security scan of the public website (#72, #96).
