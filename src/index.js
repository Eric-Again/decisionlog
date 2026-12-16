import ResolverImport from "@forge/resolver";
import { getDecision, saveDecision, getRelated } from "./resolvers/index.js";

// The package marks itself __esModule, so the class may arrive as
// the default export or nested under `.default` depending on the
// bundler — handle both so `new Resolver()` always works.
const Resolver = ResolverImport.default ?? ResolverImport;

// Standard Forge resolver wiring: the frontends call
// invoke("getDecision" | "saveDecision" | "getRelated", { context })
// and the platform dispatches each by name. (The previous
// hand-rolled handler read req.payload and dispatched on a
// `method` field, but the platform delivers invocations as
// { call: { functionKey, payload } } — so it never saw the
// payload and every call fell through to getDecision. Same bug
// class as TriageGhost's blank panel, fixed 2026-11-28.)
const resolver = new Resolver();

resolver.define("getDecision", async ({ payload }) => {
  return await getDecision(payload);
});

resolver.define("saveDecision", async ({ payload }) => {
  return await saveDecision(payload);
});

resolver.define("getRelated", async ({ payload }) => {
  return await getRelated(payload);
});

export const handler = resolver.getDefinitions();
