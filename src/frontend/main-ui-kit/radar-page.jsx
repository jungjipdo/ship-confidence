import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Box, Button, DynamicTable, Form, FormFooter, Heading, Inline, Label, Link, Lozenge, SectionMessage, Stack, Text, Textfield, useForm } from '@forge/react';
import { invoke } from '@forge/bridge';

const DEFAULT_JQL = 'statusCategory != Done AND issuetype not in subTaskIssueTypes() ORDER BY updated DESC';

const head = {
  cells: [
    { key: 'key', content: 'Issue', isSortable: true },
    { key: 'summary', content: 'Summary' },
    { key: 'score', content: 'Score', isSortable: true },
    { key: 'verdict', content: 'Verdict' },
    { key: 'risk', content: 'Biggest risk' },
  ],
};

// Small number tile for the summary row (UI Kit has no single-value chart in this version).
const Stat = ({ label, value }) => (
  <Box padding="space.200" backgroundColor="color.background.neutral" xcss={{ borderRadius: 'border.radius.200', minWidth: '140px' }}>
    <Stack space="space.050">
      <Text>{label}</Text>
      <Inline space="space.100" alignBlock="center">
        <Heading as="h2">{String(value)}</Heading>
      </Inline>
    </Stack>
  </Box>
);

const App = () => {
  const [state, setState] = useState({ loading: true, issues: [], error: null, jql: DEFAULT_JQL });
  const { handleSubmit, register } = useForm();

  const run = async (jql) => {
    setState((s) => ({ ...s, loading: true, error: null }));
    const r = await invoke('getRadar', { jql });
    setState({ loading: false, issues: r.issues ?? [], error: r.error ?? null, jql: r.jql ?? jql });
  };

  useEffect(() => { run(DEFAULT_JQL); }, []);

  const ready = state.issues.filter((i) => i.score >= 80).length;
  const risky = state.issues.filter((i) => i.score < 50).length;
  const avg = state.issues.length ? Math.round(state.issues.reduce((s, i) => s + i.score, 0) / state.issues.length) : 0;

  const rows = state.issues.map((i) => ({
    key: i.key,
    cells: [
      { key: i.key, content: <Link href={`/browse/${i.key}`}>{i.key}</Link> },
      { key: 'summary', content: i.summary },
      { key: i.score, content: <Text>{String(i.score)}</Text> },
      { key: 'verdict', content: <Lozenge appearance={i.verdict.appearance}>{i.verdict.label}</Lozenge> },
      { key: 'risk', content: i.topRisk ?? '—' },
    ],
  }));

  return (
    <Stack space="space.300">
      <Text>Every open issue gets the same seven ship-readiness checks. The riskiest work is listed first, with the concrete reason.</Text>
      <Form onSubmit={handleSubmit((d) => run(d.jql))}>
        <Label labelFor="jql">JQL</Label>
        <Textfield {...register('jql')} id="jql" defaultValue={DEFAULT_JQL} />
        <FormFooter align="start">
          <Button type="submit" appearance="primary" isDisabled={state.loading}>{state.loading ? 'Scanning…' : 'Scan'}</Button>
        </FormFooter>
      </Form>
      {state.error && <SectionMessage appearance="error" title="Search failed"><Text>{state.error}</Text></SectionMessage>}
      <Inline space="space.400">
        <Stat label="Issues scanned" value={state.issues.length} />
        <Stat label="Average score" value={avg} />
        <Stat label="Ready to ship" value={ready} />
        <Stat label="Risky" value={risky} />
      </Inline>
      <DynamicTable head={head} rows={rows} isLoading={state.loading} emptyView="No issues match this JQL." rowsPerPage={20} />
    </Stack>
  );
};

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
