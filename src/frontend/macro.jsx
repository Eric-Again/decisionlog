import React, { useEffect, useState } from "react";
import ForgeReconciler, { Text, Box, Label, Textfield, TextArea, Button } from "@forge/react";
import { invoke, view } from "@forge/bridge";

// UI Kit host compatibility (2026-12-16): @forge/react 1.1.0
// exported TextField, but the live Forge host rejected it with
// "encountered unknown component TextField". Atlassian's current
// UI Kit docs require @forge/react 10+; this app uses 12.6.2.
// Verified in the installed package: Textfield (not TextField),
// TextArea, Label, Button, Text and Box are host component names;
// input onChange receives a serialisable event with
// event.target.value; fields have no label prop, so each has a
// visible Label with labelFor matching the field id; Button takes
// children and isDisabled. Status stays a simple text field
// (default "current") instead of Select, avoiding another
// host-component and option-shape risk; the resolver validates it.
const textOf = (v) => (typeof v === "string" ? v : v?.target?.value ?? "");
const listOf = (s) => String(s || "").split(",").map((x) => x.trim()).filter(Boolean);
const today = () => new Date().toISOString().slice(0, 10);

const blankForm = () => ({
  title: "",
  decision: "",
  deciders: "",
  date: today(),
  status: "current",
  topics: "",
});

const formFrom = (d) => ({
  title: d.title || "",
  decision: d.decision || "",
  deciders: (d.deciders || []).join(", "),
  date: d.date || today(),
  status: d.status || "current",
  topics: (d.topics || []).join(", "),
});

const App = () => {
  const [context, setContext] = useState(null);
  const [record, setRecord] = useState(null);
  const [form, setForm] = useState(blankForm);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    view
      .getContext()
      .then(async (ctx) => {
        setContext(ctx);
        const loaded = await invoke("getDecision", { context: ctx });
        setRecord(loaded);
        if (loaded?.decision) setForm(formFrom(loaded.decision));
      })
      .catch((e) => setError(String(e)));
  }, []);

  if (error) return <Text>Could not load the decision: {error}</Text>;
  if (!record) return <Text>Loading the decision…</Text>;

  const pageId = context?.extension?.content?.id || record.pageId;
  const set = (field) => (v) => setForm((f) => ({ ...f, [field]: textOf(v) }));

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const result = await invoke("saveDecision", {
        context,
        pageId,
        decision: {
          title: form.title.trim(),
          decision: form.decision.trim(),
          deciders: listOf(form.deciders),
          date: form.date.trim(),
          status: form.status.trim().toLowerCase() || "current",
          topics: listOf(form.topics),
        },
      });
      if (!result?.saved) {
        setMessage(`Not saved — still missing: ${(result?.missing || ["unknown"]).join(", ")}.`);
        return;
      }
      setRecord({ pageId, decision: result.decision });
      setForm(formFrom(result.decision));
      setEditing(false);
      setMessage("Saved. This decision will now surface on related Jira issues.");
    } catch (e) {
      setMessage(`Could not save: ${String(e)}`);
    } finally {
      setSaving(false);
    }
  };

  const d = record.decision;

  if (d && !editing) {
    return (
      <Box>
        <Text>📋 Decision Log — {d.title}</Text>
        <Text>Decided: {d.decision}</Text>
        <Text>Deciders: {(d.deciders || []).join(", ")} · {d.date} · Status: {d.status || "current"}</Text>
        {(d.topics || []).length > 0 ? <Text>Topics: {d.topics.join(", ")}</Text> : null}
        {(d.linkedIssues || []).length > 0 ? <Text>Linked issues: {d.linkedIssues.join(", ")}</Text> : null}
        {d.status === "superseded" ? <Text>This decision has been superseded — see the newer record before acting on it.</Text> : null}
        {d.status === "expired" ? <Text>This decision has expired — treat it as history, not a rule.</Text> : null}
        {message ? <Text>{message}</Text> : null}
        <Button onClick={() => { setMessage(null); setEditing(true); }}>Update decision</Button>
      </Box>
    );
  }

  return (
    <Box>
      <Text>{d ? "📋 Decision Log — update this decision." : "📋 Decision Log — no decision recorded on this page yet."}</Text>
      <Text>Record one with a title, the decision, at least one decider, and a date. Topics are the words related Jira issues are matched on.</Text>
      <Box>
        <Label labelFor="decision-title">Title</Label>
        <Textfield id="decision-title" name="title" isRequired value={form.title} onChange={set("title")} placeholder="e.g. Store decisions in Forge storage" />
      </Box>
      <Box>
        <Label labelFor="decision-text">Decision</Label>
        <TextArea id="decision-text" name="decision" isRequired value={form.decision} onChange={set("decision")} placeholder="What was decided, in one or two sentences." />
      </Box>
      <Box>
        <Label labelFor="decision-deciders">Deciders (comma separated)</Label>
        <Textfield id="decision-deciders" name="deciders" isRequired value={form.deciders} onChange={set("deciders")} placeholder="e.g. Eric, Ada" />
      </Box>
      <Box>
        <Label labelFor="decision-date">Date (YYYY-MM-DD)</Label>
        <Textfield id="decision-date" name="date" isRequired value={form.date} onChange={set("date")} />
      </Box>
      <Box>
        <Label labelFor="decision-status">Status (current, superseded or expired)</Label>
        <Textfield id="decision-status" name="status" value={form.status} onChange={set("status")} />
      </Box>
      <Box>
        <Label labelFor="decision-topics">Topics (comma separated)</Label>
        <Textfield id="decision-topics" name="topics" value={form.topics} onChange={set("topics")} placeholder="e.g. storage, forge, scope" />
      </Box>
      {message ? <Text>{message}</Text> : null}
      <Button appearance="primary" isDisabled={saving} onClick={save}>
        {saving ? "Saving…" : d ? "Save update" : "Record decision"}
      </Button>
      {d ? <Button onClick={() => { setForm(formFrom(d)); setMessage(null); setEditing(false); }}>Cancel</Button> : null}
    </Box>
  );
};

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
