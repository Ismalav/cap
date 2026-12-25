import { createRequire } from "node:module";
import { expect, test, vi } from "vitest";
import { SCHEMA } from "../src/core/voyage";
const require = createRequire(import.meta.url);
const Module = require("node:module");
const charger = Module._load;
Module._load = (n: string, ...a: any[]) => (n === "electron" ? { net: {}, safeStorage: {} } : charger(n, ...a));
const { parCle, liensDe } = require("../electron/prix.cjs");

const sse = (m: any) => {
  const ev: any[] = [{ type: "message_start", message: { ...m, content: [], stop_reason: null, usage: { ...m.usage, output_tokens: 0 } } }];
  m.content.forEach((b: any, index: number) => {
    ev.push({ type: "content_block_start", index, content_block: b.type === "tool_use" ? { ...b, input: {} } : b });
    if (b.type === "tool_use") ev.push({ type: "content_block_delta", index, delta: { type: "input_json_delta", partial_json: JSON.stringify(b.input) } });
    ev.push({ type: "content_block_stop", index });
  });
  ev.push({ type: "message_delta", delta: { stop_reason: m.stop_reason, stop_sequence: null }, usage: m.usage }, { type: "message_stop" });
  return new Response(ev.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(""), { headers: { "content-type": "text/event-stream" } });
};
const usage = { input_tokens: 10000, output_tokens: 1000, server_tool_use: { web_search_requests: 2 } };
const base = { id: "m", type: "message", role: "assistant", model: "claude-opus-5-6", stop_sequence: null, usage };
const q = { consigne: "c", schema: SCHEMA, modele: "claude-opus-5-6", budgetMicro: 1e6 };

test("mode clé : suit les pauses, récupère les liens et compte le coût", async () => {
  const corps: any[] = [];
  const rep = [
    { ...base, stop_reason: "pause_turn", content: [{ type: "server_tool_use", id: "s1", name: "web_search", input: {} }, { type: "web_search_tool_result", tool_use_id: "s1", content: [{ type: "web_search_result", url: "https://a.fr/p", title: "t", encrypted_content: "x" }] }] },
    { ...base, stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "enregistrer_prix", input: { prix: [] } }] },
  ];
  const r = await parCle(q, "cle", { fetch: vi.fn(async (_u: any, o: any) => { corps.push(JSON.parse(o.body)); return sse(rep.shift()); }) });
  expect(r).toEqual({ reponse: { prix: [] }, liens: ["https://a.fr/p"], microUsd: 160000, equivalentMicroUsd: 160000 });
  expect(corps).toHaveLength(2);
  expect(corps[0].tool_choice).toBeUndefined();
  expect(corps[1].messages.at(-1).role).toBe("assistant");
});
test("mode clé : s'arrête au plafond, et une clé refusée donne un message clair", async () => {
  const pause = () => sse({ ...base, stop_reason: "pause_turn", content: [{ type: "server_tool_use", id: "s1", name: "web_search", input: {} }] });
  await expect(parCle({ ...q, budgetMicro: 150000 }, "cle", { fetch: async () => pause() })).rejects.toMatchObject({ message: expect.stringContaining("plafond"), microUsd: 80000 * 2 });
  await expect(parCle(q, "cle", { fetch: async () => new Response('{"type":"error","error":{"type":"authentication_error","message":"x"}}', { status: 401, headers: { "content-type": "application/json" } }) })).rejects.toThrow("refusée");
});
test("les liens sont lus dans un texte échappé", () => {
  expect([...liensDe('Links: [{"title":"x","url":"https://a.fr/b?c=1"}] voir https://d.fr/e.')]).toEqual(["https://a.fr/b?c=1", "https://d.fr/e"]);
});
