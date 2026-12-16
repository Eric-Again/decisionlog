import React, { useEffect, useState } from "react";
import ForgeReconciler, { Text, Box } from "@forge/react";
import { invoke, view } from "@forge/bridge";

// NOTE (2026-11-28): same fix as TriageGhost — the first version
// imported `useProductContext` and `Section` from "@forge/react",
// but the installed @forge/react 1.1.0 exports NEITHER, so the
// component would throw on first render and the panel/macro would
// stay blank with zero function invocations. Context now comes
// from `view.getContext()` (@forge/bridge), and Box is the
// container (UI Kit 2 replaced Section with Box).
const App = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    view
      .getContext()
      .then((context) => invoke("getRelated", { context }))
      .then(setData)
      .catch((e) => setError(String(e)));
  }, []);

  if (error) return <Text>Could not load past decisions: {error}</Text>;
  if (!data) return <Text>Checking past decisions…</Text>;
  if (data.related.length === 0) {
    return (
      <Box>
        <Text>📋 Past decisions — none found for this issue.</Text>
        <Text>No earlier decision touches this topic. If this issue decides something, record it in Confluence with the Decision Log macro.</Text>
      </Box>
    );
  }
  return (
    <>
      <Box>
        <Text>📋 Past decisions — {data.related.length} found ({data.summary.current} current, {data.summary.superseded} superseded, {data.summary.expired} expired)</Text>
      </Box>
      <Box>
        {data.related.map((d) => (
          <Text key={d.id}>
            {d.title} — {d.decision} ({d.status}, {d.date}, {d.deciders.join(", ")})
          </Text>
        ))}
      </Box>
      <Box>
        <Text>Read the full record in Confluence before re-deciding this.</Text>
      </Box>
    </>
  );
};

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
