import { buildRepoSearchUrl, buildIssueSearchUrl, mapRepo, mapIssue } from "./github.js";
import { repoBadges, issueBadges } from "./signals.js";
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

    const expand = document.createElement("button");
    expand.className = "expand-btn";
    expand.type = "button";
    expand.textContent = "Show good first issues";
    const issuesEl = document.createElement("div");
    issuesEl.className = "issues";
    issuesEl.hidden = true;
    card.append(expand, issuesEl);
    attachDrillIn(expand, issuesEl, repo);

    resultsEl.append(card);
  }
}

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
  if (Number.isFinite(totalCount)) {
    const head = document.createElement("p");
    head.className = "issues-head";
    head.textContent = `${totalCount} unclaimed good first issue${totalCount === 1 ? "" : "s"}`;
    container.append(head);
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

async function runSearch() {
  const language = $("#language").value.trim();
  const minStars = Number($("#minStars").value);
  const days = Number($("#activeWithin").value);
  const sortKey = $("#sortSelect").value;

  if (!language) {
    showState("Type a language to search (e.g. rust, go, python).");
    return;
  }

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
