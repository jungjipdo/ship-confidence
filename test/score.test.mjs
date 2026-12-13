import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreIssue, explain } from '../src/score.js';

const NOW = Date.parse('2026-12-13T00:00:00Z');
const done = { statusCategory: { key: 'done' }, name: 'Done' };
const todo = { statusCategory: { key: 'new' }, name: 'To Do' };
const ac = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Acceptance criteria: login works' }] }] };

test('fully ready issue scores 100', () => {
  const r = scoreIssue({ key: 'KAN-1', fields: { summary: 's', status: todo, description: ac, subtasks: [{ key: 'KAN-2', fields: { status: done } }], issuelinks: [], assignee: { displayName: 'Ann' }, fixVersions: [{ name: '1.0' }], updated: '2026-12-12T10:00:00Z', duedate: '2026-12-20' } }, NOW);
  assert.equal(r.score, 100);
  assert.equal(r.verdict.label, 'Ready to ship');
  assert.equal(r.topRisk, null);
});

test('blocked, unassigned, stale issue is risky and names the blocker', () => {
  const r = scoreIssue({ key: 'KAN-3', fields: { summary: 's', status: todo, description: null, subtasks: [{ key: 'KAN-4', fields: { status: todo } }], issuelinks: [{ type: { inward: 'is blocked by' }, inwardIssue: { key: 'KAN-9', fields: { status: todo } } }], assignee: null, fixVersions: [], updated: '2026-11-01T00:00:00Z', duedate: '2026-12-01' } }, NOW);
  assert.equal(r.score, 0);
  assert.equal(r.verdict.label, 'Risky');
  assert.match(explain(r), /Blocked by KAN-9/);
  assert.equal(r.topRisk, 'Blocked by KAN-9');
  assert.match(explain(r), /11 day\(s\) past due/);
});

test('checks without data are not counted', () => {
  const r = scoreIssue({ key: 'KAN-5', fields: { summary: 's', status: todo, description: { type: 'doc', content: [{ type: 'taskList', content: [{ type: 'taskItem', attrs: { state: 'TODO' }, content: [] }] }] }, subtasks: [], issuelinks: [], assignee: null, fixVersions: [], updated: '2026-12-12T00:00:00Z' } }, NOW);
  // applicable: acceptance 20 (pass), blockers 20 (pass), owner 10 (fail), release 10 (fail), fresh 10 (pass) -> 50/70
  assert.equal(r.score, 71);
  assert.equal(r.checks.find((c) => c.id === 'subtasks').applicable, false);
});

test('done blocker does not count', () => {
  const r = scoreIssue({ key: 'KAN-6', fields: { summary: 's', status: todo, issuelinks: [{ type: { inward: 'is blocked by' }, inwardIssue: { key: 'KAN-7', fields: { status: done } } }] } }, NOW);
  assert.equal(r.checks.find((c) => c.id === 'blockers').passed, true);
});
