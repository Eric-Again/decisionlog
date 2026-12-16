import api, { route } from "@forge/api";
import { kvs } from "@forge/kvs";
import { validateDecision, relatedDecisions, stillTrueSummary, extractText } from "../decisions.js";

// Decision Log resolver. Decisions persist in Forge key-value
// storage (@forge/kvs, storage:app scope), keyed per Confluence page and listed for
// related Jira issues. No external calls, no data leaves Atlassian.
const keyForPage = (pageId) => `decision-log:page:${pageId}`;
const INDEX_KEY = "decision-log:index";

async function readIndex() {
  const index = await kvs.get(INDEX_KEY);
  return Array.isArray(index) ? index : [];
}

async function writeIndex(index) {
  await kvs.set(INDEX_KEY, index);
}

export async function getDecision(payload) {
  const pageId = payload?.context?.extension?.content?.id || payload?.pageId || "demo";
  const record = await kvs.get(keyForPage(pageId));
  return { pageId, decision: record || null };
}

export async function saveDecision(payload) {
  const decision = payload?.decision || {};
  const check = validateDecision(decision);
  if (!check.valid) return { saved: false, missing: check.missing };
  const pageId = payload?.pageId || payload?.context?.extension?.content?.id || decision.pageId || "demo";
  const record = { ...decision, id: `dec-${pageId}`, pageId, updatedAt: new Date().toISOString().slice(0, 10) };
  await kvs.set(keyForPage(pageId), record);
  const index = await readIndex();
  if (!index.includes(pageId)) {
    index.push(pageId);
    await writeIndex(index);
  }
  return { saved: true, decision: record };
}

export async function getRelated(payload) {
  // The panel passes the Forge context, which carries only the
  // issue id/key (extension.issue, per the jira:issuePanel docs),
  // not its text — so fetch the issue itself, the same proven
  // pattern as the live TriageGhost resolver. read:jira-work is
  // already in the manifest. Any failure falls back to whatever
  // the frontend passed, so the panel never breaks.
  let context = {
    title: payload?.summary || payload?.title || "",
    description: payload?.description || "",
    labels: payload?.labels || [],
  };
  const issueKey = payload?.context?.extension?.issue?.key || payload?.context?.extension?.issue?.id || payload?.issueKey;
  if (issueKey) {
    try {
      const res = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}?fields=summary,description,labels`);
      const data = await res.json();
      if (data?.fields) {
        context = {
          title: data.fields.summary || context.title,
          description: extractText(data.fields.description) || context.description,
          labels: Array.isArray(data.fields.labels) ? data.fields.labels : context.labels,
        };
      }
    } catch (e) {
      // Keep the fallback context above.
    }
  }
  const index = await readIndex();
  const all = [];
  for (const pageId of index) {
    const record = await kvs.get(keyForPage(pageId));
    if (record) all.push(record);
  }
  return { related: relatedDecisions(all, context, 3), summary: stillTrueSummary(all) };
}
