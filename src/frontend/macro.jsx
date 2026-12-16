import React, { useEffect, useState } from "react";
import ForgeReconciler, { Text, Box } from "@forge/react";
import { invoke, view } from "@forge/bridge";

// NOTE (2026-11-28): same fix as TriageGhost — the first version
// imported `useProductContext` and `Section` from "@forge/react",
// but the installed @forge/react 1.1.0 exports NEITHER, so the
// component would throw on first render and the macro would stay
// blank with zero function invocations. Context now comes from
// `view.getContext()` (@forge/bridge), and Box is the container
// (UI Kit 2 replaced Section with Box).
const App = () => {
  const [record, setRecord] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    view
      .getContext()
      .then((context) => invoke("getDecision", { context }))
      .then(setRecord)
      .catch((e) => setError(String(e)));
  }, []);

  if (error) return <Text>Could not load the decision: {error}</Text>;
  if (!record) return <Text>Loading the decision…</Text>;
  if (!record.decision) {
    return (
      <Box>
        <Text>📋 Decision Log — no decision recorded on this page yet.</Text>
        <Text>Record one with a title, the decision, at least one decider, and a date.</Text>
      </Box>
    );
  }
  const d = record.decision;
  return (
    <Box>
      <Text>📋 Decision Log — {d.title}</Text>
      <Text>Decided: {d.decision}</Text>
      <Text>Deciders: {(d.deciders || []).join(", ")} · {d.date} · Status: {d.status || "current"}</Text>
      {(d.linkedIssues || []).length > 0 ? <Text>Linked issues: {d.linkedIssues.join(", ")}</Text> : null}
      {d.status === "superseded" ? <Text>This decision has been superseded — see the newer record before acting on it.</Text> : null}
      {d.status === "expired" ? <Text>This decision has expired — treat it as history, not a rule.</Text> : null}
    </Box>
  );
};

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
