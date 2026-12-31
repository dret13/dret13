import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SECRET = 'secret-repo-name';
const repo = (id, commits, stars, languages) => ({ id, stargazerCount: stars, languages: { edges: Object.entries(languages).map(([name, size]) => ({ size, node: { name } })) }, defaultBranchRef: { target: { history: { totalCount: commits } } } });
const REPOS = { public: [repo('r1', 3, 1, { HTML: 10 })], own: [repo('r1', 3, 1, { HTML: 10 }), repo('r2', 40, 0, { TypeScript: 90 })], org: [repo('r3', 500, 2, { Swift: 100 })] };
const AUTHORED = { public: ['p1'], own: ['p1', 'p2'], org: ['p1', 'p3'], stranger: ['p1'] };
const ORG = 'secret-org-name';
const list = nodes => ({ pageInfo: { hasNextPage: false, endCursor: null }, nodes });

const server = createServer(async (request, response) => {
  let body = '';
  for await (const chunk of request) body += chunk;
  const { query, variables } = JSON.parse(body), token = request.headers.authorization.replace('Bearer ', ''), send = (status, value) => response.writeHead(status).end(JSON.stringify(value));
  if (token === 'expired') return send(401, { message: `Bad credentials for ${SECRET}` });
  if (token === 'limited') return send(200, { data: null, errors: [{ type: 'FORBIDDEN', message: `No access to ${SECRET}` }] });
  if (query.includes('contributionCalendar')) return send(200, { data: { user: { id: 'u1', followers: { totalCount: 4 }, contributionsCollection: { contributionCalendar: { totalContributions: 7, weeks: [{ contributionDays: [{ date: '2026-12-31', weekday: 4, contributionCount: 7, contributionLevel: 'FOURTH_QUARTILE' }] }] } } } } });
  // Like GitHub, a fine-grained organization token gets nothing from viewer.repositories.
  if (query.includes('viewer')) return send(200, { data: { viewer: { repositories: list(token === 'own' ? REPOS.own : []) } } });
  if (query.includes('organization(')) return send(200, { data: { organization: { repositories: list(variables.org === ORG ? REPOS.org : []) } } });
  if (query.includes('repositories')) return send(200, { data: { user: { repositories: list(REPOS.public) } } });
  const nodes = AUTHORED[token].map(id => ({ id, repository: { owner: id === 'p3' ? { __typename: 'Organization', login: ORG } : { __typename: 'User', login: 'someone' } } }));
  send(200, { data: { user: { pullRequests: list(nodes), issues: list([]) } } });
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
test.after(() => server.close());

/** Runs fetch.mjs in a throwaway folder, so tests never touch real data. */
async function run(tokens) {
  const folder = await mkdtemp(join(tmpdir(), 'profile-'));
  try {
    for (const file of ['fetch.mjs', 'config.json']) await cp(new URL(`../${file}`, import.meta.url), join(folder, file));
    const result = await new Promise(resolve => execFile(process.execPath, [join(folder, 'fetch.mjs')], { env: { PATH: process.env.PATH, GITHUB_GRAPHQL_URL: `http://127.0.0.1:${server.address().port}`, ...tokens } }, (error, out, err) => resolve({ code: error?.code ?? 0, output: out + err })));
    return { ...result, saved: await readFile(join(folder, 'data/github.json'), 'utf8').catch(() => null) };
  } finally { await rm(folder, { recursive: true }); }
}

test('no token: says so, saves nothing, exits normally', async () => {
  const { code, output, saved } = await run({});
  assert.equal(code, 0); assert.match(output, /No token found/); assert.equal(saved, null);
});
test('built-in token only: public totals and a note about the missing tokens', async () => {
  const { code, output, saved } = await run({ GITHUB_TOKEN: 'public' }), data = JSON.parse(saved);
  assert.equal(code, 0); assert.match(output, /PROFILE_TOKEN and PROFILE_TOKEN_ORG not set/);
  assert.deepEqual([data.commits, data.repos, data.pullRequests, data.stars], [3, 1, 1, 1]);
});
test('all tokens: everything is added up once', async () => {
  const { code, output, saved } = await run({ GITHUB_TOKEN: 'public', PROFILE_TOKEN: 'own', PROFILE_TOKEN_ORG: 'org' }), data = JSON.parse(saved);
  assert.equal(code, 0); assert.doesNotMatch(output + saved, new RegExp(ORG));
  assert.deepEqual([data.commits, data.repos, data.pullRequests, data.stars], [543, 3, 3, 3]);
  assert.deepEqual(data.languages, { Swift: 100, TypeScript: 90, HTML: 10 });
  assert.equal(data.days[0].level, 4);
});
for (const [name, token] of [['expired', 'expired'], ['without enough access', 'limited']])
  test(`a token that is ${name}: fails, saves nothing, leaks nothing`, async () => {
    const { code, output, saved } = await run({ GITHUB_TOKEN: 'public', PROFILE_TOKEN: token, PROFILE_TOKEN_ORG: 'org' });
    assert.equal(code, 1); assert.equal(saved, null); assert.match(output, /^PROFILE_TOKEN:/m); assert.doesNotMatch(output, new RegExp(SECRET));
  });
test('an organization token that finds no repos: fails instead of publishing low totals', async () => {
  const { code, output, saved } = await run({ GITHUB_TOKEN: 'public', PROFILE_TOKEN: 'own', PROFILE_TOKEN_ORG: 'stranger' });
  assert.equal(code, 1); assert.equal(saved, null); assert.match(output, /^PROFILE_TOKEN_ORG: no organization repos found/m);
});
