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
