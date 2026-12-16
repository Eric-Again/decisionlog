import React, { useEffect, useState } from "react";
import ForgeReconciler, { Text, Box } from "@forge/react";
import { invoke, view } from "@forge/bridge";

// Current UI Kit (@forge/react 12.6.2): Text, Box and the default
// ForgeReconciler were verified in the installed package. Context
// comes from view.getContext() (@forge/bridge 7.5.1). A single Box
// root is used instead of a fragment for the populated state.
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
    <Box>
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
    </Box>
  );
};

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
