import React, { useEffect, useState, useCallback } from 'react';
import ForgeReconciler, { Box, Button, Heading, Inline, Lozenge, ProgressBar, SectionMessage, Spinner, Stack, Text, Strong, Icon } from '@forge/react';
import { invoke, view } from '@forge/bridge';

// One check row: icon, label and the concrete reason behind the result.
const CheckRow = ({ check }) => (
  <Inline space="space.100" alignBlock="start">
    <Icon glyph={!check.applicable ? 'question-circle' : check.passed ? 'check-circle' : 'cross-circle'} label={check.passed ? 'passed' : 'failed'} color={!check.applicable ? 'color.icon.subtle' : check.passed ? 'color.icon.success' : 'color.icon.danger'} />
    <Stack space="space.0">
      <Text><Strong>{check.label}</Strong>{check.applicable ? ` (${check.weight} pts)` : ' (not counted)'}</Text>
      <Text>{check.detail}</Text>
    </Stack>
  </Inline>
);

const App = () => {
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const ctx = await view.getContext();
      setResult(await invoke('getIssueScore', { issueKey: ctx.extension.issue.key }));
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading && !result) return <Spinner label="Checking ship readiness" />;
  if (error) return <SectionMessage appearance="error" title="Could not check this issue"><Text>{error}</Text></SectionMessage>;

  return (
    <Stack space="space.200">
      <Inline space="space.150" alignBlock="center" spread="space-between">
        <Inline space="space.100" alignBlock="center">
          <Heading as="h3">{`${result.score} / 100`}</Heading>
          <Lozenge appearance={result.verdict.appearance} isBold>{result.verdict.label}</Lozenge>
        </Inline>
        <Button appearance="subtle" onClick={load} isDisabled={loading}>{loading ? 'Checking…' : 'Re-check'}</Button>
      </Inline>
      <ProgressBar value={result.score / 100} appearance={result.score >= 80 ? 'success' : 'default'} ariaLabel="Ship confidence" />
      {result.topRisk && (
        <SectionMessage appearance="warning" title="Biggest risk">
          <Text>{result.topRisk}</Text>
        </SectionMessage>
      )}
      <Box>
        <Stack space="space.150">
          {result.checks.map((c) => <CheckRow key={c.id} check={c} />)}
        </Stack>
      </Box>
    </Stack>
  );
};

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
