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

test("repoBadges drops the redundant 'ago' when active today", () => {
  const repo = { stars: 10, language: null, pushedAt: NOW };
  assert.deepEqual(repoBadges(repo, NOW).find((b) => b.kind === "active"), {
    kind: "active",
    label: "active today",
  });
});

test("issueBadges drops the redundant 'ago' when opened today", () => {
  const issue = { createdAt: NOW, comments: 0 };
  assert.equal(
    issueBadges(issue, NOW).find((b) => b.kind === "age").label,
    "opened today"
  );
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
