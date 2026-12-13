// Rovo action: lets any Rovo agent (including the Ship Confidence agent) check one issue on demand.
import { scoreIssue, explain } from './score';
import { fetchIssue } from './resolvers/index';

export async function getShipConfidence(payload) {
  const key = String(payload?.issueKey ?? payload?.context?.jira?.issueKey ?? '').trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9_]+-\d+$/.test(key)) return 'Please give a Jira issue key such as KAN-12.';
  try {
    return explain(scoreIssue(await fetchIssue(key)));
  } catch (e) {
    return `Could not read ${key}: ${e.message}`;
  }
}
