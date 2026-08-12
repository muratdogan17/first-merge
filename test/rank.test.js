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
