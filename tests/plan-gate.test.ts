import { test } from "node:test";
import assert from "node:assert/strict";
import { checkAdRoute } from "../src/app/api/check-ad/handler.ts";
import { checkContractRoute } from "../src/app/api/check-contract/handler.ts";
import { interviewRoute } from "../src/app/api/interview/handler.ts";
import { allowedMode, handle } from "../src/lib/http.ts";

test("allowedMode keeps smart mode only when the plan allows it", () => {
  assert.equal(allowedMode("smart", false), "fast");
  assert.equal(allowedMode("smart", true), "smart");
  assert.equal(allowedMode("fast", true), "fast");
});

test("handle passes the plan decision through to the route", async () => {
  const route = handle(async (_req, smartAllowed: boolean) => ({ smartAllowed }));
  const res = await route(new Request("http://localhost"), false);
  assert.deepEqual(await res.json(), { smartAllowed: false });
});

const modelsCalled = async (route: (req: Request, smartAllowed: boolean) => Promise<Response>, request: () => Request, smartAllowed: boolean) => {
  const calls: string[] = [];
  const realFetch = globalThis.fetch;
  process.env.GEMINI_API_KEY = "test-key";
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    calls.push(String(input instanceof Request ? input.url : input).match(/models\/([^:]+):/)?.[1] ?? String(input));
    return new Response('{"error":{"code":400,"message":"stop here"}}', { status: 400, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  const log = console.error;
  console.error = () => {};
  try {
    await route(request(), smartAllowed);
  } finally {
    globalThis.fetch = realFetch;
    console.error = log;
  }
  assert.ok(calls.length > 0, "the model was never called");
  return calls;
};

const AD = "Dicari staf admin untuk kantor kami di Surabaya, kirim lamaran.";
const post = (body: BodyInit, type?: string) => () =>
  new Request("http://localhost/api", { method: "POST", body, headers: type ? { "content-type": type } : {} });

const adBypass = post(JSON.stringify({ text: AD, mode: "smart" }), "text/plain; x=multipart/form-data");

const contractForm = () => {
  const boundary = "qa";
  const part = (head: string, value: string) => `--${boundary}\r\nContent-Disposition: form-data; ${head}\r\n\r\n${value}\r\n`;
  const body = `${part('name="mode"', "smart")}--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="a.png"\r\nContent-Type: image/png\r\n\r\nx\r\n--${boundary}--\r\n`;
  return post(body, `Multipart/Form-Data; boundary=${boundary}`)();
};

const interviewTwice = () => {
  const form = new FormData();
  form.append("role", "Staf Admin");
  form.append("mode", "fast");
  form.append("mode", "smart");
  return post(form)();
};

for (const [name, route, request] of [
  ["job ad", checkAdRoute, adBypass],
  ["contract", checkContractRoute, contractForm],
  ["interview", interviewRoute, interviewTwice],
] as const) {
  test(`${name} check never reaches the thorough model without a plan that allows it`, async () => {
    for (const model of await modelsCalled(route, request, false)) assert.match(model, /flash-lite/);
    assert.ok((await modelsCalled(route, request, true)).some((model) => !model.includes("flash-lite")), "control: smart is requested");
  });
}

test("checks still running count against the free quota until they finish", async () => {
  const { canRunCheck, createRunningCounter } = await import("../src/lib/billing/plan.ts");
  const running = createRunningCounter();
  const plan = { isPremium: false, checksThisMonth: 4, monthlyLimit: 5 };
  const tryRun = () => {
    const allowed = canRunCheck({ ...plan, checksThisMonth: plan.checksThisMonth + running.count("u") }, "fast").allowed;
    return allowed ? running.start("u") : null;
  };
  const first = tryRun();
  assert.ok(first);
  assert.equal(tryRun(), null);
  first();
  first();
  assert.equal(running.count("u"), 0);
  assert.ok(tryRun());
});

test("a capped body read refuses bodies over the limit, even without a length header", async () => {
  const { readCappedText } = await import("../src/lib/http.ts");
  const stream = (text: string) => new Request("http://x", { method: "POST", body: new Blob([text]).stream(), duplex: "half" } as RequestInit);
  assert.equal(await readCappedText(stream("hello"), 5), "hello");
  assert.equal(await readCappedText(stream("hello!"), 5), null);
  assert.equal(await readCappedText(new Request("http://x", { method: "POST", headers: { "content-length": "99" }, body: "x" }), 5), null);
});
