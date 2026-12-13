# Ship Confidence for Jira

Ship Confidence tells a software team, in one glance, whether a Jira work item is really ready to ship — and if not, exactly what is missing.

It runs seven explainable checks on every issue and turns them into a 0–100 score:

| Check | Weight | Passes when |
|---|---|---|
| No open blockers | 20 | nothing linked as "is blocked by" is still open |
| Sub-tasks finished | 20 | every sub-task is done (not counted if there are none) |
| Acceptance criteria written | 20 | the description has an acceptance-criteria / definition-of-done section or a checklist |
| Has an owner | 10 | the issue is assigned |
| Targeted to a release | 10 | a fix version is set |
| Recently active | 10 | updated in the last 7 days |
| Not past due | 10 | the due date has not passed (not counted if there is none) |

80+ is **Ready to ship**, 50–79 **Needs attention**, below 50 **Risky**. The single biggest risk is called out by name (for example "Blocked by SHIP-3").

## Where it shows up

- **Issue panel** (`jira:issuePanel`): score, verdict, biggest risk and every check with its concrete reason. One click to re-check.
- **Release Radar** (`jira:globalPage`): run any JQL and see every matching issue ranked riskiest-first, with the reason next to each one.
- **Rovo agent + action** (`rovo:agent`, `action`): the *Ship Confidence* agent calls the `get-ship-confidence` action, reports the score and turns each failed check into a next step. Other Rovo agents can call the same action as a tool.

## How it works

- Built on Atlassian Forge with UI Kit (`@forge/react`), Forge resolvers and Node.js 24.
- All Jira calls run `asUser()`, so people only ever see scores for issues they can already open.
- Only one scope: `read:jira-work`. No data leaves Atlassian and nothing is stored.
- The scoring is a pure function (`src/score.js`) with unit tests (`node --test test/`).

## Run it yourself

```sh
npm install
forge register        # once, creates your own app id
forge deploy -e production
forge install --site <your-site>.atlassian.net --product jira -e production
```

Open any issue, choose the apps icon › **Ship Confidence**, or open **Apps › Release Radar**.

## License

MIT. See [PRIVACY.md](PRIVACY.md) and [TERMS.md](TERMS.md).
