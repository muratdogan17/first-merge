export function sortRepos(repos, key = "active") {
  const arr = [...repos];
  if (key === "stars") {
    arr.sort((a, b) => b.stars - a.stars);
  } else {
    arr.sort((a, b) => new Date(b.pushedAt) - new Date(a.pushedAt));
  }
  return arr;
}
