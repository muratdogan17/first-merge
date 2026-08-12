import { test } from "node:test";
import assert from "node:assert/strict";
import { buildRepoSearchUrl, buildIssueSearchUrl, mapRepo, mapIssue } from "../github.js";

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
    "good-first-issues:>=3 stars:>=500 language:rust pushed:>2026-06-01"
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
  assert.ok(q.includes("good-first-issues:>=1"));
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
