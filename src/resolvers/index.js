// Backend for the issue panel and the Release Radar page.
// Calls run as the current user (asUser), so Jira's own permission checks decide what each person can see.
import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { scoreIssue, ISSUE_FIELDS } from '../score';

const resolver = new Resolver();

export async function fetchIssue(issueKey) {
  const res = await api
    .asUser()
    .requestJira(route`/rest/api/3/issue/${issueKey}?fields=${ISSUE_FIELDS.join(',')}`, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Jira returned ${res.status} for ${issueKey}`);
  return res.json();
}

resolver.define('getIssueScore', async ({ payload, context }) => {
  const key = payload?.issueKey ?? context?.extension?.issue?.key;
  return scoreIssue(await fetchIssue(key));
});

resolver.define('getRadar', async ({ payload }) => {
  const jql = (payload?.jql || 'statusCategory != Done AND issuetype not in subTaskIssueTypes() ORDER BY updated DESC').slice(0, 1000);
  const res = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ jql, maxResults: 50, fields: ISSUE_FIELDS }),
  });
  if (!res.ok) return { error: `Jira search failed (${res.status}): ${(await res.text()).slice(0, 200)}`, issues: [] };
  const data = await res.json();
  const issues = (data.issues ?? []).map((i) => scoreIssue(i)).sort((a, b) => a.score - b.score);
  return { jql, issues };
});

export const handler = resolver.getDefinitions();
