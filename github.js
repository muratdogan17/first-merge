const REPO_SEARCH = "https://api.github.com/search/repositories";
const ISSUE_SEARCH = "https://api.github.com/search/issues";

export function buildRepoSearchUrl({
  language,
  minStars = 0,
  activeSinceISO,
  minGoodFirstIssues = 1,
  perPage = 30,
}) {
  const parts = [`good-first-issues:>=${minGoodFirstIssues}`, `stars:>=${minStars}`];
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
