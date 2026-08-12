# first-merge

Find active, prestigious repos with unclaimed good first issues — where your PR actually lands, not just a list of issues.

Most "good first issue" trackers dump you into a firehose of stale tickets on abandoned repos, or issues five other people already claimed. first-merge narrows that down: it looks for repos that are still active and reasonably well-known, then lets you drill into the unclaimed good-first-issues inside them, one repo at a time.

## Screenshot

_(A screenshot of the search results will be added here.)_

## Features

- **Transparent signals.** Every repo and issue shows plain, visible badges — activity, stars, age, unclaimed status. There is no hidden score deciding things for you; what you see is what the data says.
- **Unclaimed-issue filter.** The issue drill-in only surfaces good first issues that are open and unassigned — nobody has been formally assigned to them. Comment count is shown alongside as a soft signal of how much contention or discussion an issue already has.
- **Prestige and activity signals.** Star count and recent push activity are shown side by side, because a repo that's popular but dormant is a very different bet from one that's small but alive.
- **Lazy per-repo drill-in.** Issues are not fetched for every result up front. You expand a repo card, and only then does it ask GitHub for that repo's issues.
- **No auth.** Nothing to sign in to, no token to generate, no OAuth screen.
- **No build, no dependencies.** It's HTML, CSS, and vanilla JS modules. Open it in a browser or serve it with any static file server.

## How it works

first-merge is a static page that talks to the public [GitHub Search API](https://docs.github.com/en/rest/search) directly from your browser — there is no backend, no proxy, and no server-side code at all.

That matters for the rate limit: GitHub's unauthenticated search API is limited per client IP, not per app. Because every visitor calls GitHub from their own browser with their own IP, the app itself never needs credentials and can stay fully static. The tradeoff is that the unauthenticated budget is tight, so first-merge is deliberately stingy with requests — a single repo search runs when you search, and a single issue search runs only when you expand a specific repo's card, never before.

## Run locally

No install step, no bundler. Just serve the directory:

```
python3 -m http.server 8766
```

Then open [http://localhost:8766](http://localhost:8766).

## Run tests

```
npm test
```

This runs `node --test` directly — there are no packages to install. The tests cover the pure logic: building GitHub search queries, mapping API responses into the app's shape, computing badges/signals, and ranking results.

## Data and attribution

Search results come from the public GitHub Search API. first-merge is an unofficial, community-made tool and is not affiliated with or endorsed by GitHub.

## License

MIT — see [LICENSE](LICENSE).

---

`.gitignore` excludes `node_modules/` (unused, since there are no dependencies), editor folders like `.vscode/` and `.idea/`, and OS-generated files like `.DS_Store`. There's nothing else to keep out of version control — the whole app is source.
