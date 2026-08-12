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
