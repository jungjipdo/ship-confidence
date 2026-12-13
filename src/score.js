// Ship Confidence scoring: turns one Jira issue (REST v3 JSON) into a readiness score with reasons.
// Pure function, no Forge imports, so it runs the same in resolvers, Rovo actions and unit tests.

const DAY = 24 * 60 * 60 * 1000;
const STALE_DAYS = 7;

// Walk Atlassian Document Format and collect plain text plus task-list stats.
function readAdf(node, acc = { text: [], tasks: 0, tasksDone: 0 }) {
  if (!node || typeof node !== 'object') return acc;
  if (node.type === 'text' && node.text) acc.text.push(node.text);
  if (node.type === 'taskItem') {
    acc.tasks += 1;
    if (node.attrs?.state === 'DONE') acc.tasksDone += 1;
  }
  for (const child of node.content ?? []) readAdf(child, acc);
  return acc;
}

const isDone = (status) => status?.statusCategory?.key === 'done';

const CHECKS = [
  {
    id: 'acceptance',
    label: 'Acceptance criteria written',
    weight: 20,
    run(f) {
      const adf = readAdf(f.description);
      const text = adf.text.join(' ');
      const hasHeading = /acceptance criteria|definition of done|\bAC\s*:/i.test(text);
      if (adf.tasks > 0) {
        return { passed: true, detail: `${adf.tasks} checklist item(s) in the description` };
      }
      return hasHeading
        ? { passed: true, detail: 'Description has an acceptance criteria section' }
        : { passed: false, detail: 'No acceptance criteria or checklist in the description' };
    },
  },
  {
    id: 'subtasks',
    label: 'Sub-tasks finished',
    weight: 20,
    run(f) {
      const subs = f.subtasks ?? [];
      if (subs.length === 0) return { passed: true, applicable: false, detail: 'No sub-tasks' };
      const open = subs.filter((s) => !isDone(s.fields?.status));
      return open.length === 0
        ? { passed: true, detail: `All ${subs.length} sub-task(s) done` }
        : { passed: false, detail: `${open.length} of ${subs.length} sub-task(s) still open: ${open.map((s) => s.key).join(', ')}` };
    },
  },
  {
    id: 'blockers',
    label: 'No open blockers',
    weight: 20,
    run(f) {
      const blockers = (f.issuelinks ?? []).filter(
        (l) => l.inwardIssue && /block/i.test(l.type?.inward ?? '') && !isDone(l.inwardIssue.fields?.status),
      );
      return blockers.length === 0
        ? { passed: true, detail: 'Nothing open is blocking this issue' }
        : { passed: false, detail: `Blocked by ${blockers.map((l) => l.inwardIssue.key).join(', ')}` };
    },
  },
  {
    id: 'owner',
    label: 'Has an owner',
    weight: 10,
    run(f) {
      return f.assignee
        ? { passed: true, detail: `Assigned to ${f.assignee.displayName}` }
        : { passed: false, detail: 'Unassigned' };
    },
  },
  {
    id: 'release',
    label: 'Targeted to a release',
    weight: 10,
    run(f) {
      const v = f.fixVersions ?? [];
      return v.length > 0
        ? { passed: true, detail: `Fix version: ${v.map((x) => x.name).join(', ')}` }
        : { passed: false, detail: 'No fix version set' };
    },
  },
  {
    id: 'fresh',
    label: 'Recently active',
    weight: 10,
    run(f, now) {
      if (!f.updated) return { passed: true, applicable: false, detail: 'No update time' };
      const days = Math.floor((now - Date.parse(f.updated)) / DAY);
      return days <= STALE_DAYS
        ? { passed: true, detail: days === 0 ? 'Updated today' : `Updated ${days} day(s) ago` }
        : { passed: false, detail: `No updates for ${days} days` };
    },
  },
  {
    id: 'due',
    label: 'Not past due',
    weight: 10,
    run(f, now) {
      if (!f.duedate) return { passed: true, applicable: false, detail: 'No due date' };
      const late = Math.floor((now - Date.parse(`${f.duedate}T23:59:59Z`)) / DAY);
      return late <= 0
        ? { passed: true, detail: `Due ${f.duedate}` }
        : { passed: false, detail: `${late} day(s) past due (${f.duedate})` };
    },
  },
];

export const ISSUE_FIELDS = ['summary', 'status', 'description', 'subtasks', 'issuelinks', 'assignee', 'fixVersions', 'updated', 'duedate', 'issuetype', 'priority'];

export function verdict(score) {
  if (score >= 80) return { label: 'Ready to ship', appearance: 'success' };
  if (score >= 50) return { label: 'Needs attention', appearance: 'moved' };
  return { label: 'Risky', appearance: 'removed' };
}

export function scoreIssue(issue, now = Date.now()) {
  const f = issue.fields ?? {};
  const checks = CHECKS.map((c) => {
    const r = c.run(f, now);
    return { id: c.id, label: c.label, weight: c.weight, applicable: r.applicable !== false, passed: r.passed, detail: r.detail };
  });
  const counted = checks.filter((c) => c.applicable);
  const total = counted.reduce((s, c) => s + c.weight, 0);
  const got = counted.filter((c) => c.passed).reduce((s, c) => s + c.weight, 0);
  const score = total === 0 ? 100 : Math.round((got / total) * 100);
  // Ties go to the risk that most often stops a release outright.
  const order = ['blockers', 'subtasks', 'due', 'acceptance', 'owner', 'release', 'fresh'];
  const risks = counted.filter((c) => !c.passed).sort((a, b) => b.weight - a.weight || order.indexOf(a.id) - order.indexOf(b.id));
  return {
    key: issue.key,
    summary: f.summary ?? '',
    status: f.status?.name ?? '',
    done: isDone(f.status),
    score,
    verdict: verdict(score),
    checks,
    topRisk: risks[0]?.detail ?? null,
  };
}

// One-paragraph explanation, used by the Rovo action so an agent can quote it.
export function explain(result) {
  const lines = result.checks
    .filter((c) => c.applicable)
    .map((c) => `${c.passed ? 'PASS' : 'FAIL'} ${c.label}: ${c.detail}`);
  return `${result.key} "${result.summary}" scores ${result.score}/100 (${result.verdict.label}).\n${lines.join('\n')}`;
}
