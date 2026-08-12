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
  let activeLabel;
  if (f.days > STALE_DAYS) activeLabel = `stale · ${f.label}`;
  else if (f.days === 0) activeLabel = "active today";
  else activeLabel = `active ${f.label} ago`;
  badges.push({ kind: "active", label: activeLabel });
  return badges;
}

export function issueBadges(issue, now) {
  const f = freshness(issue.createdAt, now);
  const c = issue.comments;
  const comments = c === 0 ? "no comments" : c === 1 ? "1 comment" : `${c} comments`;
  const ageLabel = f.days === 0 ? "opened today" : `opened ${f.label} ago`;
  return [
    { kind: "age", label: ageLabel },
    { kind: "comments", label: comments },
    { kind: "unclaimed", label: "unclaimed" },
  ];
}
