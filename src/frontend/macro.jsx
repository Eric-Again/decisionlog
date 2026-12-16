import React, { useEffect, useState } from "react";
import ForgeReconciler, { Text, Box, TextField, TextArea, Select, Option, Button } from "@forge/react";
import { invoke, view } from "@forge/bridge";

// NOTE (2026-11-28): same fix as TriageGhost — the first version
// imported `useProductContext` and `Section` from "@forge/react",
// but the installed @forge/react 1.1.0 exports NEITHER, so the
// component would throw on first render and the macro would stay
// blank with zero function invocations. Context now comes from
// `view.getContext()` (@forge/bridge), and Box is the container
// (UI Kit 2 replaced Section with Box).
//
// Form components (2026-12-16) verified against the installed
// @forge/react 1.1.0 itself, not current docs (which describe a
// newer major with different names/props):
//   out/components.d.ts + out/components.js export TextField,
//   TextArea, Select, Option and Button.
//   out/types/components.d.ts: TextField/TextArea take
//   name, label, value, onChange(text: string); Select takes
//   name, label, onChange(option: { label, value }) with Option
//   children (label, value, defaultSelected); Button takes
//   text (not children) and onClick.
// textOf() also accepts a DOM-style event, in case the host passes
// one instead of the typed string.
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
          status: form.status || "current",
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
        <Button text="Update decision" onClick={() => { setMessage(null); setEditing(true); }} />
      </Box>
    );
  }

  return (
    <Box>
      <Text>{d ? "📋 Decision Log — update this decision." : "📋 Decision Log — no decision recorded on this page yet."}</Text>
      <Text>Record one with a title, the decision, at least one decider, and a date. Topics are the words related Jira issues are matched on.</Text>
      <TextField name="title" label="Title" isRequired value={form.title} onChange={set("title")} placeholder="e.g. Store decisions in Forge storage" />
      <TextArea name="decision" label="Decision" isRequired value={form.decision} onChange={set("decision")} placeholder="What was decided, in one or two sentences." />
      <TextField name="deciders" label="Deciders (comma separated)" isRequired value={form.deciders} onChange={set("deciders")} placeholder="e.g. Eric, Ada" />
      <TextField name="date" label="Date (YYYY-MM-DD)" isRequired value={form.date} onChange={set("date")} />
      <Select
        name="status"
        label="Status"
        onChange={(option) => setForm((f) => ({ ...f, status: option?.value || "current" }))}
      >
        <Option label="Current" value="current" defaultSelected={form.status === "current"} />
        <Option label="Superseded" value="superseded" defaultSelected={form.status === "superseded"} />
        <Option label="Expired" value="expired" defaultSelected={form.status === "expired"} />
      </Select>
      <TextField name="topics" label="Topics (comma separated)" value={form.topics} onChange={set("topics")} placeholder="e.g. storage, forge, scope" />
      {message ? <Text>{message}</Text> : null}
      <Button
        text={saving ? "Saving…" : d ? "Save update" : "Record decision"}
        appearance="primary"
        disabled={saving}
        onClick={save}
      />
      {d ? <Button text="Cancel" onClick={() => { setForm(formFrom(d)); setMessage(null); setEditing(false); }} /> : null}
    </Box>
  );
};

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
