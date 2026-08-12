# first-merge — Design Spec

- **Date:** 2026-08-12
- **Status:** Approved (design), pre-implementation
- **Author:** Murat Doğan

## One-line positioning (the wedge)

> goodfirstissue.dev *lists* beginner issues; **first-merge** shows you the repos where your PR will actually be **seen and merged, not wasted** — surfaced through prestige, liveliness, and "unclaimed" signals, all visible.

If this sentence doesn't separate us from existing tools, there is no product. Everything below serves it.

## Who it's for & the real blocker

**Primary user:** a developer who contributes to open source for **career / visibility** (the author is this user → dogfood advantage).

**Real blocker (not discovery):** *confidence.* "Will this get merged? Is this repo prestigious/active? Is my work going to be visible, or will my PR rot unmerged / on an already-claimed issue?" Existing tools list issues but expose none of this.

> ⚠️ Assumption to keep honest: the author is n=1. We validate that this pain generalizes via dogfooding before adding scope.

## The win (success moment)

**Activation, not habit.** A successful session = the user quickly finds **one** prestigious, active, *unclaimed* issue they feel confident enough to click and open a PR on. Measurable, demoable, shareable. Habit/retention features are explicitly deferred.

## Architecture & constraints

- **Pure static, no auth, no backend.** Vanilla HTML/CSS/JS. Same "clone-and-run / just-open-index.html" identity as the author's HN "Who is Hiring" tool — this is what made that tool spreadable.
- **Client-side GitHub API calls.** Rate limits are counted **per visitor IP**, not shared (a backend would share one IP and collapse). This is what makes static + no-auth viable.
- **Unauthenticated budget is tight** (REST ~60/hr, Search ~10/min). The whole data design minimizes calls.
- Token-based enrichment is a **future opt-in**, not part of MVP.

## Data model & signals

**Repo layer — one cheap search call** drives the feed:

```
q = good-first-issues:>N stars:>M language:X pushed:>YYYY-MM-DD sort:stars
GET /search/repositories
```

Returns inline, in a single call:
- **stars** → prestige / visibility proxy
- **good-first-issues count** → genuinely has beginner work
- **pushed_at** → liveliness (a dead repo won't merge)
- **language** filter → the user's stack

**Issue layer — one call, only when a repo is expanded (lazy):**

```
q = repo:{owner}/{name} label:"good first issue" is:issue is:open no:assignee
GET /search/issues
```

Per-issue signals:
- **age / freshness** (created_at, updated_at)
- **unclaimed** (`no:assignee` in query; this is the highest-value trust signal)
- **comment count** (soft signal — many comments ≈ contested / informally claimed)

Budget is spent only on repos the user actually opens.

## Ranking — transparent (no black box)

Our audience is developers, who distrust opaque scores. So: **no hidden composite score.**

- Every card shows **explicit badges**: stars, freshness, "unclaimed", liveliness.
- Default order is a sensible balance — *alive + prestigious-enough + actually has beginner issues* — and the user can **re-sort** (Most active / Most beginner issues / Most stars).
- The user always understands **why** something is where it is.

## Filters (minimum)

- **Language** (required — the user's stack)
- **Minimum stars** threshold
- **Active in the last X days**

Nothing more for MVP.

## Explicit non-goals (YAGNI — this defines the product)

Deferred to later iterations, not MVP:

- Auth / personal token (later opt-in for deeper signals)
- Merge-rate / maintainer-responsiveness signals (expensive — many calls per repo)
- Notifications, saved/favorites, seen-tracking
- Maintainer side of the marketplace
- Non-GitHub sources (GitLab, etc.)

## Riskiest assumption & how we validate it

**Assumption:** prestige + freshness + unclaimed signals are enough to create confidence *without* merge-rate data.

**Cheapest test:** dogfood. Does the author find and actually open a PR on an issue they'd otherwise have missed? If the cheap signals don't produce confidence, add the token-based merge-rate layer **later**. (Name the riskiest assumption; test it the cheapest way — before writing more code.)

## Reusable DNA from the HN tool

Vanilla JS/CSS/HTML, static hosting, dark mode, EN/TR i18n pattern, `localStorage` for lightweight state, single file-set. Same zero-friction, shareable posture. Reuse selectively; keep the MVP lean.

## Tech stack

- HTML + CSS + vanilla JS, no build step, no dependencies
- GitHub REST Search API (public, unauthenticated)
- Static hosting (GitHub Pages), MIT license — same as the HN tool

## Deferred decision

- Deep signals via optional user token (merge rate, responsiveness) — post-MVP, opt-in.
