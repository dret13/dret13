// Reads GitHub totals and saves them to profile/data/github.json.
//
//   GITHUB_TOKEN       public data and the contribution calendar (built in to GitHub Actions)
//   PROFILE_TOKEN      optional, read-only: private repos owned by the user
//   PROFILE_TOKEN_ORG  optional, read-only: private repos owned by the user's organization
//
// Actions logs on a public repo are public, so this file only ever prints and saves totals.
// Never log a repo name, an organization name or a raw API error message (they can contain both).
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const API = process.env.GITHUB_GRAPHQL_URL || 'https://api.github.com/graphql';
const LEVELS = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const here = path => new URL(path, import.meta.url);

class FetchError extends Error {}

async function query(source, text, variables = {}) {
  let response;
  try {
    response = await fetch(API, {
      method: 'POST',
      headers: { authorization: `Bearer ${source.token}`, 'content-type': 'application/json', 'user-agent': 'profile-cards' },
      body: JSON.stringify({ query: text, variables }),
      signal: AbortSignal.timeout(30_000)
    });
  } catch {
    throw new FetchError(`${source.name}: could not reach GitHub.`);
  }
  if (response.status === 401) throw new FetchError(`${source.name}: GitHub rejected this token. It may have expired or been revoked.`);
  if (!response.ok) throw new FetchError(`${source.name}: GitHub answered with status ${response.status}.`);
  const { data, errors } = await response.json();
  if (errors?.length) {
    const types = [...new Set(errors.map(e => e.type || 'UNKNOWN'))].join(', ');
    throw new FetchError(`${source.name}: GitHub returned ${types}. Check that the token can read Contents, Issues, Metadata and Pull requests.`);
  }
  return data;
}

async function pages(source, text, variables, pick) {
  const nodes = [];
  let after = null;
  do {
    const page = pick(await query(source, text, { ...variables, after }));
    nodes.push(...page.nodes.filter(Boolean));
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (after);
  return nodes;
}

const REPO_FIELDS = `pageInfo { hasNextPage endCursor }
  nodes {
    id stargazerCount
    languages(first: 50) { edges { size node { name } } }
    defaultBranchRef { target { ... on Commit { history(author: { id: $author }) { totalCount } } } }
  }`;
const PUBLIC_REPOS = `query($login: String!, $author: ID!, $after: String) {
  user(login: $login) { repositories(first: 50, after: $after, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) { ${REPO_FIELDS} } }
}`;
const OWN_REPOS = `query($author: ID!, $after: String) {
  viewer { repositories(first: 50, after: $after, affiliations: OWNER, ownerAffiliations: OWNER, isFork: false) { ${REPO_FIELDS} } }
}`;
const ORG_REPOS = `query($org: String!, $author: ID!, $after: String) {
  organization(login: $org) { repositories(first: 50, after: $after, isFork: false) { ${REPO_FIELDS} } }
}`;
const authored = kind => `query($login: String!, $after: String) {
  user(login: $login) { ${kind}(first: 100, after: $after) { pageInfo { hasNextPage endCursor } nodes { id repository { owner { __typename login } } } } }
}`;

async function listRepos(source, login, author, contributions) {
  if (source.name === 'GITHUB_TOKEN') return pages(source, PUBLIC_REPOS, { login, author }, d => d.user.repositories);
  if (source.name === 'PROFILE_TOKEN') return pages(source, OWN_REPOS, { author }, d => d.viewer.repositories);
  // A fine-grained organization token gets an empty list from "viewer.repositories", so ask the organization itself.
  // Its name comes from the user's own pull requests and issues, which keeps it out of this public repo.
  const owners = contributions.map(c => c.repository.owner).filter(o => o.__typename === 'Organization');
  const lists = await Promise.all([...new Set(owners.map(o => o.login))].map(org => pages(source, ORG_REPOS, { org, author }, d => d.organization.repositories)));
  // Stop here rather than publish totals with the organization missing.
  if (!lists.flat().length) throw new FetchError(`${source.name}: no organization repos found. Check the token's resource owner and that it covers all repositories.`);
  return lists.flat();
}

export async function collect(login, env) {
  const sources = [
    { name: 'GITHUB_TOKEN', token: env.GITHUB_TOKEN },
    { name: 'PROFILE_TOKEN', token: env.PROFILE_TOKEN },
    { name: 'PROFILE_TOKEN_ORG', token: env.PROFILE_TOKEN_ORG }
  ].filter(s => s.token);
  if (!sources.length) return null;

  // The first source is the public one when it is available, so the calendar follows the
  // "Private contributions" setting on the profile page.
  const { user } = await query(sources[0], `query($login: String!) {
    user(login: $login) {
      id
      followers { totalCount }
      contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { date weekday contributionCount contributionLevel } } } }
    }
  }`, { login });

  // Sources overlap, so everything is keyed by id and counted once.
  const repos = new Map(), pulls = new Set(), issues = new Set();
  await Promise.all(sources.map(async source => {
    const [pullList, issueList] = await Promise.all([
      pages(source, authored('pullRequests'), { login }, d => d.user.pullRequests),
      pages(source, authored('issues'), { login }, d => d.user.issues)
    ]);
    const repoList = await listRepos(source, login, user.id, [...pullList, ...issueList]);
    repoList.forEach(r => repos.set(r.id, r));
    pullList.forEach(p => pulls.add(p.id));
    issueList.forEach(i => issues.add(i.id));
  }));

  const languages = {};
  let commits = 0, stars = 0;
  for (const repo of repos.values()) {
    commits += repo.defaultBranchRef?.target?.history?.totalCount ?? 0;
    stars += repo.stargazerCount;
    for (const { size, node } of repo.languages.edges) languages[node.name] = (languages[node.name] ?? 0) + size;
  }
  const calendar = user.contributionsCollection.contributionCalendar;
  return {
    fetchedAt: new Date().toISOString(),
    sources: sources.map(s => s.name),
    commits, stars, pullRequests: pulls.size, issues: issues.size, repos: repos.size,
    followers: user.followers.totalCount,
    languages: Object.fromEntries(Object.entries(languages).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))),
    contributions: calendar.totalContributions,
    days: calendar.weeks.flatMap((week, w) => week.contributionDays.map(d => ({ date: d.date, week: w, weekday: d.weekday, count: d.contributionCount, level: LEVELS[d.contributionLevel] })))
  };
}

async function main() {
  const { username } = JSON.parse(await readFile(here('config.json'), 'utf8'));
  let data;
  try {
    data = await collect(username, process.env);
  } catch (error) {
    const message = error instanceof FetchError ? error.message : 'Unexpected problem while reading GitHub data.';
    console.error(process.env.GITHUB_ACTIONS ? `::error::${message}` : message);
    console.error('Nothing was saved, so the cards already published stay as they are.');
    process.exitCode = 1;
    return;
  }
  if (!data) {
    console.log('No token found, so no data was fetched. Set GITHUB_TOKEN to use real numbers.');
    return;
  }
  const missing = ['PROFILE_TOKEN', 'PROFILE_TOKEN_ORG'].filter(name => !process.env[name]);
  if (missing.length) {
    const note = `${missing.join(' and ')} not set: private repos are not counted in full.`;
    console.log(process.env.GITHUB_ACTIONS ? `::warning::${note}` : note);
  }
  await mkdir(here('data/'), { recursive: true });
  await writeFile(here('data/github.json'), JSON.stringify(data));
  console.log(`Saved: ${data.contributions} contributions, ${data.commits} commits, ${data.pullRequests} pull requests, ${data.issues} issues, ${data.stars} stars, ${data.repos} repos.`);
}

if (import.meta.main) await main();
