# first-merge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static, no-auth web app that surfaces prestigious, active, unclaimed "good first issue" repos on GitHub so a developer can confidently pick an issue their PR will actually get merged on.

**Architecture:** Pure static HTML/CSS/vanilla-JS (ES modules), no build step, no runtime dependencies. Pure logic (query building, response normalization, signal derivation, ranking) lives in small importable modules unit-tested with Node's built-in test runner. DOM wiring, live GitHub API calls, and rendering live in `app.js` and are verified in the browser. All GitHub calls are unauthenticated and run client-side, so rate limits count against each visitor's own IP.

**Tech Stack:** HTML, CSS, vanilla JavaScript (ESM). GitHub REST Search API (public, unauthenticated). Node `node --test` for unit tests (dev-only, no install). Static hosting (GitHub Pages). MIT license.

## Global Constraints

- No build step; no runtime dependencies; browser loads `app.js` as `<script type="module">`.
- The only dev tool is Node's built-in test runner (`node --test`) — no npm packages installed.
- `package.json` contains `"type": "module"` so `.js` files are ESM in both Node and the browser.
- All GitHub requests are **unauthenticated**, client-side, to `https://api.github.com`, with header `Accept: application/vnd.github+json`.
- **Transparent signals only** — no hidden composite score. Every ranking factor is a visible badge.
- Pure functions must never call `Date.now()` internally; callers pass `now` in (keeps tests deterministic).
- MVP non-goals (do NOT build): auth/token, merge-rate/responsiveness signals, notifications, saved/favorites, maintainer side, non-GitHub sources.
- License: MIT, copyright "Murat Doğan", year 2026.

---

## File Structure

- `package.json` — `{"type":"module","scripts":{"test":"node --test"}}`
- `github.js` — URL building + API response normalization (pure)
- `signals.js` — freshness + badge derivation (pure)
- `rank.js` — repo sorting (pure)
- `app.js` — DOM wiring, live fetch, render, lazy issue drill-in, filters, states (browser-only)
- `index.html` — markup: filter bar, results container, state region
- `style.css` — styling, dark mode, responsive
- `test/github.test.js`, `test/signals.test.js`, `test/rank.test.js` — unit tests
- `README.md`, `LICENSE`, `.gitignore`

---

## Task 1: Scaffold + GitHub query building

**Files:**
- Create: `package.json`
- Create: `github.js`
- Create: `test/github.test.js`
- Create: `.gitignore`

**Interfaces:**
- Produces: `buildRepoSearchUrl({ language, minStars, activeSinceISO, minGoodFirstIssues, perPage }) → string`
- Produces: `buildIssueSearchUrl(repoFullName, { perPage } = {}) → string`

- [ ] **Step 1: Create `.gitignore`**

```
.DS_Store
Thumbs.db
.vscode/
.idea/
node_modules/
```

- [ ] **Step 2: Create `package.json`**

```json
{
  "name": "first-merge",
  "version": "0.1.0",
  "type": "module",
  "private": true,
  "scripts": {
    "test": "node --test"
  }
}
```

- [ ] **Step 3: Write the failing test** (`test/github.test.js`)

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildRepoSearchUrl, buildIssueSearchUrl } from "../github.js";

test("buildRepoSearchUrl composes qualifiers into the q param", () => {
  const url = buildRepoSearchUrl({
    language: "rust",
    minStars: 500,
    activeSinceISO: "2026-06-01",
    minGoodFirstIssues: 3,
    perPage: 30,
  });
  const u = new URL(url);
  assert.equal(u.origin + u.pathname, "https://api.github.com/search/repositories");
  assert.equal(
    u.searchParams.get("q"),
    "good-first-issues:>3 stars:>500 language:rust pushed:>2026-06-01"
  );
  assert.equal(u.searchParams.get("sort"), "stars");
  assert.equal(u.searchParams.get("order"), "desc");
  assert.equal(u.searchParams.get("per_page"), "30");
});

test("buildRepoSearchUrl omits language qualifier when language is empty", () => {
  const url = buildRepoSearchUrl({
    language: "",
    minStars: 0,
    activeSinceISO: "2026-01-01",
    minGoodFirstIssues: 1,
  });
  const q = new URL(url).searchParams.get("q");
  assert.ok(!q.includes("language:"), `q should not include language: got "${q}"`);
  assert.ok(q.includes("good-first-issues:>1"));
});

test("buildIssueSearchUrl targets one repo, open, unassigned good-first-issues", () => {
  const url = buildIssueSearchUrl("rust-lang/rust", { perPage: 20 });
  const u = new URL(url);
  assert.equal(u.origin + u.pathname, "https://api.github.com/search/issues");
  assert.equal(
    u.searchParams.get("q"),
    'repo:rust-lang/rust label:"good first issue" is:issue is:open no:assignee'
  );
  assert.equal(u.searchParams.get("sort"), "created");
  assert.equal(u.searchParams.get("order"), "desc");
  assert.equal(u.searchParams.get("per_page"), "20");
});
```

- [ ] **Step 4: Run test to verify it fails**

Run: `node --test test/github.test.js`
Expected: FAIL — `buildRepoSearchUrl` / `buildIssueSearchUrl` not exported.

- [ ] **Step 5: Implement `github.js` (query builders only)**

```js
const REPO_SEARCH = "https://api.github.com/search/repositories";
const ISSUE_SEARCH = "https://api.github.com/search/issues";

export function buildRepoSearchUrl({
  language,
  minStars = 0,
  activeSinceISO,
  minGoodFirstIssues = 1,
  perPage = 30,
}) {
  const parts = [`good-first-issues:>${minGoodFirstIssues}`, `stars:>${minStars}`];
  if (language) parts.push(`language:${language}`);
  if (activeSinceISO) parts.push(`pushed:>${activeSinceISO}`);

  const url = new URL(REPO_SEARCH);
  url.searchParams.set("q", parts.join(" "));
  url.searchParams.set("sort", "stars");
  url.searchParams.set("order", "desc");
  url.searchParams.set("per_page", String(perPage));
  return url.toString();
}

export function buildIssueSearchUrl(repoFullName, { perPage = 20 } = {}) {
  const q = `repo:${repoFullName} label:"good first issue" is:issue is:open no:assignee`;
  const url = new URL(ISSUE_SEARCH);
  url.searchParams.set("q", q);
  url.searchParams.set("sort", "created");
  url.searchParams.set("order", "desc");
  url.searchParams.set("per_page", String(perPage));
  return url.toString();
}
```

- [ ] **Step 6: Run test to verify it passes**

Run: `node --test test/github.test.js`
Expected: PASS (3 tests).

- [ ] **Step 7: Commit**

```bash
git add package.json .gitignore github.js test/github.test.js
git commit -m "feat: GitHub search URL builders + scaffold"
```

---

## Task 2: GitHub response normalization

**Files:**
- Modify: `github.js` (add `mapRepo`, `mapIssue`)
- Modify: `test/github.test.js` (add tests)

**Interfaces:**
- Consumes: nothing new.
- Produces: `mapRepo(raw) → { id, fullName, owner, name, htmlUrl, stars, language, pushedAt, description, openIssues }`
- Produces: `mapIssue(raw) → { id, number, title, htmlUrl, createdAt, updatedAt, comments }`

- [ ] **Step 1: Write the failing test** (append to `test/github.test.js`)

```js
import { mapRepo, mapIssue } from "../github.js";

test("mapRepo normalizes a repo search item", () => {
  const raw = {
    id: 42,
    full_name: "rust-lang/rust",
    name: "rust",
    owner: { login: "rust-lang" },
    html_url: "https://github.com/rust-lang/rust",
    stargazers_count: 91000,
    language: "Rust",
    pushed_at: "2026-08-10T12:00:00Z",
    description: "Empowering everyone",
    open_issues_count: 9000,
  };
  assert.deepEqual(mapRepo(raw), {
    id: 42,
    fullName: "rust-lang/rust",
    owner: "rust-lang",
    name: "rust",
    htmlUrl: "https://github.com/rust-lang/rust",
    stars: 91000,
    language: "Rust",
    pushedAt: "2026-08-10T12:00:00Z",
    description: "Empowering everyone",
    openIssues: 9000,
  });
});

test("mapIssue normalizes an issue search item", () => {
  const raw = {
    id: 7,
    number: 123,
    title: "Fix typo in docs",
    html_url: "https://github.com/x/y/issues/123",
    created_at: "2026-08-01T00:00:00Z",
    updated_at: "2026-08-05T00:00:00Z",
    comments: 2,
  };
  assert.deepEqual(mapIssue(raw), {
    id: 7,
    number: 123,
    title: "Fix typo in docs",
    htmlUrl: "https://github.com/x/y/issues/123",
    createdAt: "2026-08-01T00:00:00Z",
    updatedAt: "2026-08-05T00:00:00Z",
    comments: 2,
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/github.test.js`
Expected: FAIL — `mapRepo` / `mapIssue` not exported.

- [ ] **Step 3: Implement (append to `github.js`)**

```js
export function mapRepo(raw) {
  return {
    id: raw.id,
    fullName: raw.full_name,
    owner: raw.owner?.login ?? raw.full_name.split("/")[0],
    name: raw.name,
    htmlUrl: raw.html_url,
    stars: raw.stargazers_count ?? 0,
    language: raw.language ?? null,
    pushedAt: raw.pushed_at,
    description: raw.description ?? "",
    openIssues: raw.open_issues_count ?? 0,
  };
}

export function mapIssue(raw) {
  return {
    id: raw.id,
    number: raw.number,
    title: raw.title,
    htmlUrl: raw.html_url,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    comments: raw.comments ?? 0,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test test/github.test.js`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add github.js test/github.test.js
git commit -m "feat: normalize GitHub repo/issue responses"
```

---

## Task 3: Signal & badge derivation

**Files:**
- Create: `signals.js`
- Create: `test/signals.test.js`

**Interfaces:**
- Consumes: mapped repo/issue objects from Task 2.
- Produces: `freshness(iso, now) → { days, label }`
- Produces: `formatStars(n) → string`
- Produces: `repoBadges(repo, now) → Array<{ kind, label }>`
- Produces: `issueBadges(issue, now) → Array<{ kind, label }>`

- [ ] **Step 1: Write the failing test** (`test/signals.test.js`)

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { freshness, formatStars, repoBadges, issueBadges } from "../signals.js";

const NOW = "2026-08-12T00:00:00Z";

test("freshness computes day distance and a human label", () => {
  assert.deepEqual(freshness("2026-08-12T00:00:00Z", NOW), { days: 0, label: "today" });
  assert.deepEqual(freshness("2026-08-09T00:00:00Z", NOW), { days: 3, label: "3d" });
  assert.deepEqual(freshness("2026-06-13T00:00:00Z", NOW), { days: 60, label: "2mo" });
  assert.deepEqual(freshness("2025-08-12T00:00:00Z", NOW), { days: 365, label: "1y" });
});

test("formatStars abbreviates thousands", () => {
  assert.equal(formatStars(950), "950");
  assert.equal(formatStars(1200), "1.2k");
  assert.equal(formatStars(91000), "91k");
});

test("repoBadges surfaces stars, language, and activity", () => {
  const repo = { stars: 1200, language: "Rust", pushedAt: "2026-08-09T00:00:00Z" };
  assert.deepEqual(repoBadges(repo, NOW), [
    { kind: "stars", label: "★ 1.2k" },
    { kind: "lang", label: "Rust" },
    { kind: "active", label: "active 3d ago" },
  ]);
});

test("repoBadges marks stale repos", () => {
  const repo = { stars: 10, language: null, pushedAt: "2025-08-12T00:00:00Z" };
  const badges = repoBadges(repo, NOW);
  assert.ok(!badges.some((b) => b.kind === "lang"), "no language badge when language is null");
  assert.deepEqual(badges.find((b) => b.kind === "active"), {
    kind: "active",
    label: "stale · 1y",
  });
});

test("issueBadges surfaces age, comments, and unclaimed", () => {
  const issue = { createdAt: "2026-08-09T00:00:00Z", comments: 2 };
  assert.deepEqual(issueBadges(issue, NOW), [
    { kind: "age", label: "opened 3d ago" },
    { kind: "comments", label: "2 comments" },
    { kind: "unclaimed", label: "unclaimed" },
  ]);
});

test("issueBadges says '1 comment' and 'no comments' correctly", () => {
  assert.equal(
    issueBadges({ createdAt: NOW, comments: 1 }, NOW).find((b) => b.kind === "comments").label,
    "1 comment"
  );
  assert.equal(
    issueBadges({ createdAt: NOW, comments: 0 }, NOW).find((b) => b.kind === "comments").label,
    "no comments"
  );
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/signals.test.js`
Expected: FAIL — module not found / exports missing.

- [ ] **Step 3: Implement `signals.js`**

```js
const DAY = 86400000;
const STALE_DAYS = 180;

export function freshness(iso, now) {
  const days = Math.max(0, Math.floor((new Date(now) - new Date(iso)) / DAY));
  let label;
  if (days === 0) label = "today";
  else if (days < 30) label = `${days}d`;
  else if (days < 365) label = `${Math.floor(days / 30)}mo`;
  else label = `${Math.floor(days / 365)}y`;
  return { days, label };
}

export function formatStars(n) {
  if (n < 1000) return String(n);
  const k = n / 1000;
  return (k >= 10 ? Math.round(k) : Math.round(k * 10) / 10) + "k";
}

export function repoBadges(repo, now) {
  const badges = [{ kind: "stars", label: `★ ${formatStars(repo.stars)}` }];
  if (repo.language) badges.push({ kind: "lang", label: repo.language });
  const f = freshness(repo.pushedAt, now);
  badges.push({
    kind: "active",
    label: f.days > STALE_DAYS ? `stale · ${f.label}` : `active ${f.label} ago`,
  });
  return badges;
}

export function issueBadges(issue, now) {
  const f = freshness(issue.createdAt, now);
  const c = issue.comments;
  const comments = c === 0 ? "no comments" : c === 1 ? "1 comment" : `${c} comments`;
  return [
    { kind: "age", label: `opened ${f.label} ago` },
    { kind: "comments", label: comments },
    { kind: "unclaimed", label: "unclaimed" },
  ];
}
```

Note: `freshness` with `days === 0` produces `"active today ago"` — the label reads slightly oddly for repos but is acceptable for MVP; do not special-case it now (YAGNI).

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test test/signals.test.js`
Expected: PASS (6 tests).

- [ ] **Step 5: Commit**

```bash
git add signals.js test/signals.test.js
git commit -m "feat: freshness + badge derivation"
```

---

## Task 4: Repo ranking

**Files:**
- Create: `rank.js`
- Create: `test/rank.test.js`

**Interfaces:**
- Consumes: mapped repo objects.
- Produces: `sortRepos(repos, key) → Repo[]` where `key ∈ "active" | "stars"`. Returns a new array; does not mutate input. Default (`"active"`) sorts by most recent `pushedAt`; `"stars"` by descending `stars`.

- [ ] **Step 1: Write the failing test** (`test/rank.test.js`)

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { sortRepos } from "../rank.js";

const repos = [
  { fullName: "a", stars: 100, pushedAt: "2026-08-01T00:00:00Z" },
  { fullName: "b", stars: 900, pushedAt: "2026-07-01T00:00:00Z" },
  { fullName: "c", stars: 500, pushedAt: "2026-08-10T00:00:00Z" },
];

test("sortRepos by stars is descending", () => {
  assert.deepEqual(sortRepos(repos, "stars").map((r) => r.fullName), ["b", "c", "a"]);
});

test("sortRepos by active is most-recently-pushed first", () => {
  assert.deepEqual(sortRepos(repos, "active").map((r) => r.fullName), ["c", "a", "b"]);
});

test("sortRepos does not mutate the input array", () => {
  const copy = [...repos];
  sortRepos(repos, "stars");
  assert.deepEqual(repos, copy);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/rank.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `rank.js`**

```js
export function sortRepos(repos, key = "active") {
  const arr = [...repos];
  if (key === "stars") {
    arr.sort((a, b) => b.stars - a.stars);
  } else {
    arr.sort((a, b) => new Date(b.pushedAt) - new Date(a.pushedAt));
  }
  return arr;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test test/rank.test.js`
Expected: PASS (3 tests). Then run the whole suite: `npm test` (Expected: all tests pass).

- [ ] **Step 5: Commit**

```bash
git add rank.js test/rank.test.js
git commit -m "feat: repo ranking (active/stars)"
```

---

## Task 5: HTML + CSS skeleton

**Files:**
- Create: `index.html`
- Create: `style.css`

**Interfaces:**
- Produces (DOM contract consumed by `app.js` in later tasks): elements with ids
  `#language`, `#minStars`, `#activeWithin`, `#sortSelect`, `#searchBtn`, `#results`, `#state`.

- [ ] **Step 1: Create `index.html`**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>first-merge — find issues your PR will actually land</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <header class="topbar">
    <div class="inner">
      <h1>first-merge</h1>
      <p class="tagline">Find active, prestigious repos with unclaimed good first issues — where your PR actually lands.</p>

      <form id="filters" class="filters">
        <input id="language" class="input" type="text" placeholder="Language (e.g. rust, go, typescript)" autocomplete="off" />
        <label class="field">Min stars
          <select id="minStars">
            <option value="100">100+</option>
            <option value="500" selected>500+</option>
            <option value="2000">2k+</option>
            <option value="10000">10k+</option>
          </select>
        </label>
        <label class="field">Active within
          <select id="activeWithin">
            <option value="30" selected>30 days</option>
            <option value="90">90 days</option>
            <option value="365">1 year</option>
          </select>
        </label>
        <label class="field">Sort
          <select id="sortSelect">
            <option value="active" selected>Recently active</option>
            <option value="stars">Most stars</option>
          </select>
        </label>
        <button id="searchBtn" class="btn" type="submit">Search</button>
      </form>
    </div>
  </header>

  <main id="results" class="results"></main>
  <div id="state" class="state">Enter a language and hit Search.</div>

  <footer class="foot">
    Data from the public GitHub Search API. Not affiliated with GitHub.
  </footer>

  <script type="module" src="app.js"></script>
</body>
</html>
```

- [ ] **Step 2: Create `style.css`** (theme-aware, responsive; mirror the visual language of the author's HN tool)

```css
:root {
  --bg: #f6f7f9; --surface: #fff; --surface-2: #f0f2f5; --border: #e2e5ea;
  --text: #1a1d21; --text-soft: #5b6470; --text-faint: #8a929d;
  --accent: #2da44e; --accent-soft: #e8f5ec; --radius: 12px;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #14161a; --surface: #1d2025; --surface-2: #24282f; --border: #2e333b;
    --text: #e8eaed; --text-soft: #a8b0bb; --text-faint: #767e89;
    --accent: #3fb950; --accent-soft: #16301f;
  }
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; line-height: 1.5; }
.inner, .results { max-width: 860px; margin: 0 auto; padding: 20px; }
.topbar { border-bottom: 1px solid var(--border); background: var(--surface); }
h1 { margin: 0; font-size: 22px; }
.tagline { margin: 4px 0 14px; color: var(--text-soft); font-size: 14px; }
.filters { display: flex; gap: 8px; flex-wrap: wrap; align-items: end; }
.input, select { padding: 9px 12px; font-size: 14px; color: var(--text);
  background: var(--surface-2); border: 1px solid var(--border); border-radius: 10px; outline: none; }
.input { flex: 1 1 220px; }
.field { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--text-faint); }
.btn { padding: 9px 16px; font-size: 14px; font-weight: 600; color: #fff;
  background: var(--accent); border: none; border-radius: 10px; cursor: pointer; }
.results { display: flex; flex-direction: column; gap: 12px; }
.state { max-width: 860px; margin: 0 auto; padding: 24px 20px; color: var(--text-faint); text-align: center; }
.state.error { color: #d23f3f; }
.repo-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 16px 18px; }
.repo-head { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
.repo-name { font-size: 16px; font-weight: 700; text-decoration: none; color: var(--text); }
.repo-name:hover { color: var(--accent); }
.repo-desc { margin: 6px 0 0; font-size: 14px; color: var(--text-soft); }
.badges { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.badge { font-size: 12px; font-weight: 600; padding: 3px 9px; border-radius: 6px;
  background: var(--surface-2); color: var(--text-soft); }
.badge.stars { background: var(--accent-soft); color: var(--accent); }
.badge.unclaimed { background: var(--accent-soft); color: var(--accent); }
.expand-btn { margin-top: 12px; font-size: 13px; font-weight: 600; color: var(--accent);
  background: none; border: none; cursor: pointer; padding: 0; }
.issues { margin-top: 12px; display: flex; flex-direction: column; gap: 8px; }
.issue { padding: 10px 12px; background: var(--surface-2); border-radius: 8px; }
.issue-title { font-size: 14px; font-weight: 600; color: var(--text); text-decoration: none; }
.issue-title:hover { color: var(--accent); }
.foot { max-width: 860px; margin: 0 auto; padding: 30px 20px; color: var(--text-faint); font-size: 12px; text-align: center; }
@media (max-width: 560px) { .input { flex: 1 1 100%; } }
```

- [ ] **Step 3: Verify skeleton in the browser**

Create `.claude/launch.json` with a static server on port 8766, start it, and open the page.
Expected: page renders the header, filter bar (language, min stars, active-within, sort, Search button), and the state text "Enter a language and hit Search." Check the console: no errors.

- [ ] **Step 4: Commit**

```bash
git add index.html style.css
git commit -m "feat: page skeleton + styles"
```

---

## Task 6: Fetch and render the repo feed

**Files:**
- Create: `app.js`

**Interfaces:**
- Consumes: `buildRepoSearchUrl`, `mapRepo` (github.js); `repoBadges` (signals.js); `sortRepos` (rank.js).
- Produces (internal): `runSearch()`, `renderRepos(repos)`, `activeSinceISO(days, now)`, `githubGet(url)`.

- [ ] **Step 1: Implement `app.js` — fetch + render**

```js
import { buildRepoSearchUrl, mapRepo } from "./github.js";
import { repoBadges } from "./signals.js";
import { sortRepos } from "./rank.js";

const $ = (s) => document.querySelector(s);
const resultsEl = $("#results");
const stateEl = $("#state");

function showState(text, isError = false) {
  resultsEl.innerHTML = "";
  stateEl.textContent = text;
  stateEl.classList.toggle("error", isError);
  stateEl.hidden = false;
}

function activeSinceISO(days, now = new Date()) {
  const d = new Date(now.getTime() - days * 86400000);
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
}

async function githubGet(url) {
  const res = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
  if (res.status === 403 || res.status === 429) {
    throw new Error("GitHub rate limit reached. Wait a minute and try again.");
  }
  if (!res.ok) throw new Error(`GitHub error ${res.status}`);
  return res.json();
}

function badge(b) {
  const el = document.createElement("span");
  el.className = `badge ${b.kind}`;
  el.textContent = b.label;
  return el;
}

function renderRepos(repos) {
  stateEl.hidden = true;
  resultsEl.innerHTML = "";
  const now = new Date().toISOString();
  for (const repo of repos) {
    const card = document.createElement("article");
    card.className = "repo-card";

    const head = document.createElement("div");
    head.className = "repo-head";
    const a = document.createElement("a");
    a.className = "repo-name";
    a.href = repo.htmlUrl;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = repo.fullName;
    head.append(a);
    card.append(head);

    if (repo.description) {
      const p = document.createElement("p");
      p.className = "repo-desc";
      p.textContent = repo.description;
      card.append(p);
    }

    const badges = document.createElement("div");
    badges.className = "badges";
    repoBadges(repo, now).forEach((b) => badges.append(badge(b)));
    card.append(badges);

    resultsEl.append(card);
  }
}

async function runSearch() {
  const language = $("#language").value.trim();
  const minStars = Number($("#minStars").value);
  const days = Number($("#activeWithin").value);
  const sortKey = $("#sortSelect").value;

  showState("Searching…");
  try {
    const url = buildRepoSearchUrl({
      language,
      minStars,
      activeSinceISO: activeSinceISO(days),
      minGoodFirstIssues: 1,
    });
    const data = await githubGet(url);
    const repos = (data.items || []).map(mapRepo);
    if (repos.length === 0) {
      showState("No matching repos. Try a lower star threshold or a wider activity window.");
      return;
    }
    renderRepos(sortRepos(repos, sortKey));
  } catch (err) {
    showState(err.message, true);
  }
}

$("#filters").addEventListener("submit", (e) => {
  e.preventDefault();
  runSearch();
});
```

- [ ] **Step 2: Verify in the browser (live GitHub call)**

Reload the page, type `rust` in the language field, click Search.
Expected: repo cards render with name, description, and badges (★ stars, language, activity). Console: no errors. Network: a `search/repositories` request returns 200. Take a screenshot.

- [ ] **Step 3: Verify sort works**

Change Sort to "Most stars", Search again.
Expected: cards reorder by descending stars.

- [ ] **Step 4: Commit**

```bash
git add app.js
git commit -m "feat: fetch + render repo feed with badges"
```

---

## Task 7: Lazy issue drill-in

**Files:**
- Modify: `app.js`

**Interfaces:**
- Consumes: `buildIssueSearchUrl`, `mapIssue` (github.js); `issueBadges` (signals.js); `githubGet` (Task 6).
- Produces (internal): `attachDrillIn(card, repo)`, `renderIssues(container, issues)`.

- [ ] **Step 1: Add an expand button + lazy issue loader to each repo card**

In `renderRepos`, after appending `badges`, add an expand control and a container:

```js
    const expand = document.createElement("button");
    expand.className = "expand-btn";
    expand.type = "button";
    expand.textContent = "Show good first issues";
    const issuesEl = document.createElement("div");
    issuesEl.className = "issues";
    issuesEl.hidden = true;
    card.append(expand, issuesEl);
    attachDrillIn(expand, issuesEl, repo);
```

Then add these functions to `app.js`:

```js
function renderIssues(container, issues, totalCount) {
  container.innerHTML = "";
  const now = new Date().toISOString();
  if (issues.length === 0) {
    const p = document.createElement("p");
    p.className = "repo-desc";
    p.textContent = "No unclaimed good first issues right now.";
    container.append(p);
    return;
  }
  for (const issue of issues) {
    const row = document.createElement("div");
    row.className = "issue";
    const a = document.createElement("a");
    a.className = "issue-title";
    a.href = issue.htmlUrl;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = `#${issue.number} ${issue.title}`;
    row.append(a);
    const badges = document.createElement("div");
    badges.className = "badges";
    issueBadges(issue, now).forEach((b) => badges.append(badge(b)));
    row.append(badges);
    container.append(row);
  }
}

function attachDrillIn(button, container, repo) {
  let loaded = false;
  button.addEventListener("click", async () => {
    if (container.hidden === false) {
      container.hidden = true;
      button.textContent = "Show good first issues";
      return;
    }
    container.hidden = false;
    button.textContent = "Hide good first issues";
    if (loaded) return;
    container.textContent = "Loading issues…";
    try {
      const data = await githubGet(buildIssueSearchUrl(repo.fullName));
      const issues = (data.items || []).map(mapIssue);
      renderIssues(container, issues, data.total_count);
      loaded = true;
    } catch (err) {
      container.textContent = err.message;
    }
  });
}
```

Add the import at the top of `app.js`:

```js
import { buildRepoSearchUrl, buildIssueSearchUrl, mapRepo, mapIssue } from "./github.js";
import { repoBadges, issueBadges } from "./signals.js";
```

- [ ] **Step 2: Verify in the browser**

Search `rust`, click "Show good first issues" on a card.
Expected: the row expands and lazy-loads unclaimed good-first-issues with title link and badges (opened Xd ago, N comments, unclaimed). Clicking again collapses without re-fetching. Console: no errors; only one `search/issues` request per repo. Screenshot.

- [ ] **Step 3: Commit**

```bash
git add app.js
git commit -m "feat: lazy good-first-issue drill-in per repo"
```

---

## Task 8: Empty-language guard + rate-limit UX polish

**Files:**
- Modify: `app.js`

**Interfaces:**
- Consumes: existing `runSearch`, `showState`.

- [ ] **Step 1: Guard empty language and improve the initial hint**

In `runSearch`, before building the URL:

```js
  if (!language) {
    showState("Type a language to search (e.g. rust, go, python).");
    return;
  }
```

- [ ] **Step 2: Verify the guardrails in the browser**

1. Clear the language field and Search → shows the "Type a language…" hint, no network call.
2. Search a valid language repeatedly/fast until GitHub returns 403 → the friendly "GitHub rate limit reached…" message appears (error style), not a raw stack trace. (If you can't trigger it, confirm the branch by temporarily pointing `githubGet` at a URL that 403s, then revert.)

- [ ] **Step 3: Commit**

```bash
git add app.js
git commit -m "feat: empty-language guard + rate-limit messaging"
```

---

## Task 9: Docs, license, launch config, final verification

**Files:**
- Create: `README.md`
- Create: `LICENSE`
- Create: `.claude/launch.json`

- [ ] **Step 1: Create `.claude/launch.json`**

```json
{
  "version": "0.0.1",
  "configurations": [
    { "name": "static", "runtimeExecutable": "python3", "runtimeArgs": ["-m", "http.server", "8766"], "port": 8766 }
  ]
}
```

- [ ] **Step 2: Create `LICENSE`** (MIT, "Murat Doğan", 2026 — same text as the author's other repos).

- [ ] **Step 3: Create `README.md`**

Include: one-line positioning (the wedge sentence from the spec), a screenshot placeholder, features (transparent signals, unclaimed filter, prestige/activity, lazy drill-in, no auth, no build), how it works (client-side GitHub Search API, per-IP rate limits, unauthenticated budget), how to run (`python3 -m http.server 8766`), how to run tests (`npm test` → `node --test`), data/attribution (GitHub, unaffiliated), and MIT license. Add `.gitignore` note that only `node_modules/` (unused) and OS files are ignored.

- [ ] **Step 4: Full verification pass**

- Run `npm test` → all unit tests pass (github, signals, rank).
- In the browser: search a language, confirm repo cards + badges, expand a card, confirm issues load, toggle sort, trigger the empty-language guard. Console clean. Take a final screenshot for the README.

- [ ] **Step 5: Commit**

```bash
git add README.md LICENSE .claude/launch.json
git commit -m "docs: README, license, launch config"
```

---

## Self-Review (completed)

- **Spec coverage:** user/win (Tasks 6–7 deliver the "confident click" via repo feed + unclaimed-issue drill-in); pure-static/no-auth/per-IP (Global Constraints, Task 6 `githubGet`); repo-search data path with stars/gfi/pushed/language (Task 1 query, Task 2 map); issue drill-in with age/unclaimed/comments (Tasks 1/2/7); transparent badges, no hidden score (Task 3, `repoBadges`/`issueBadges`); filters language/min-stars/active-within + re-sort (Tasks 5/6/8); non-goals honored (no auth/merge-rate/favorites anywhere). Reusable DNA: dark mode + vanilla static (Task 5).
- **Placeholder scan:** no TBD/TODO; all code steps contain runnable code. README content is enumerated (Task 9) rather than dumped verbatim — acceptable since it is prose, not logic.
- **Type consistency:** `buildRepoSearchUrl`/`buildIssueSearchUrl`/`mapRepo`/`mapIssue` (github.js), `freshness`/`formatStars`/`repoBadges`/`issueBadges` (signals.js), `sortRepos` (rank.js), and internal `githubGet`/`activeSinceISO`/`renderRepos`/`attachDrillIn`/`renderIssues` are used with consistent names and signatures across tasks. DOM ids in Task 5 (`#language`, `#minStars`, `#activeWithin`, `#sortSelect`, `#results`, `#state`, `#filters`) match those read in Tasks 6–8.
- **Deferred-by-design (not gaps):** EN/TR i18n and localStorage state are reusable DNA but intentionally out of MVP; exact good-first-issue count shown only on drill-in (repo search does not return it inline — a known refinement of the spec).
