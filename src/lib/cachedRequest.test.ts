import { test } from "node:test";
import assert from "node:assert/strict";
import { abortable, cachedRequest, keyedRequest } from "./cachedRequest.ts";

test("cached value is reused within TTL, refetched after expiry or when forced", async () => {
  let clock = 0, calls = 0;
  const cache = cachedRequest(async () => ++calls, 1000, () => clock);
  assert.equal(await cache.get(), 1);
  clock = 999;
  assert.equal(await cache.get(), 1);
  clock = 1000;
  assert.equal(await cache.get(), 2, "TTL이 지나면 새로 받는다");
  assert.equal(await cache.get(true), 3, "force는 저장값을 무시한다");
  cache.invalidate();
  assert.equal(await cache.get(), 4, "무효화 후에는 새로 받는다");
  assert.equal(calls, 4);
});

test("concurrent callers share one in-flight request, including a forced one", async () => {
  let calls = 0, release!: (n: number) => void;
  const cache = cachedRequest(() => { calls++; return new Promise<number>((r) => { release = r; }); }, 1000, () => 0);
  const a = cache.get(), b = cache.get(), c = cache.get(true);
  release(7);
  assert.deepEqual(await Promise.all([a, b, c]), [7, 7, 7]);
  assert.equal(calls, 1);
});

test("failures are not cached and the next call retries", async () => {
  let calls = 0;
  const cache = cachedRequest(async () => { calls++; if (calls === 1) throw new Error("down"); return "ok"; }, 1000, () => 0);
  await assert.rejects(cache.get(), /down/);
  assert.equal(await cache.get(), "ok");
  assert.equal(await cache.get(), "ok");
  assert.equal(calls, 2);
});

test("an infinite TTL keeps a successful value for the session", async () => {
  let clock = 0, calls = 0;
  const cache = cachedRequest(async () => ++calls, Number.POSITIVE_INFINITY, () => clock);
  await cache.get();
  clock = 1e12;
  assert.equal(await cache.get(), 1);
});

test("abortable stops waiting on abort without cancelling the shared promise", async () => {
  let release!: (v: string) => void;
  const shared = new Promise<string>((r) => { release = r; });
  const controller = new AbortController();
  const waiting = abortable(shared, controller.signal);
  controller.abort();
  await assert.rejects(waiting, (e: unknown) => e instanceof DOMException && e.name === "AbortError");
  release("still done");
  assert.equal(await abortable(shared, new AbortController().signal), "still done");
  const aborted = new AbortController();
  aborted.abort();
  await assert.rejects(abortable(Promise.resolve(1), aborted.signal));
});

test("keyed cache reuses each key within TTL, shares in-flight requests and never mixes keys", async () => {
  let clock = 0;
  const calls: string[] = [];
  let release!: () => void;
  let gate: Promise<void> = Promise.resolve();
  const cache = keyedRequest(
    async (a: { date: string; method: string }) => {
      calls.push(`${a.date}|${a.method}`);
      await gate;
      return `${a.date}:${a.method}:${calls.length}`;
    },
    (a) => `${a.date}|${a.method}`,
    1000,
    2,
    () => clock,
  );
  const latest = { date: "2026-12-03", method: "hybrid" };
  assert.equal(await cache.get(latest), "2026-12-03:hybrid:1");
  assert.equal(await cache.get({ ...latest }), "2026-12-03:hybrid:1", "같은 조건은 재사용");
  assert.equal(await cache.get({ ...latest, method: "summary" }), "2026-12-03:summary:2", "방식이 다르면 따로");
  assert.equal(await cache.get(latest, true), "2026-12-03:hybrid:3", "force는 새로 받는다");
  clock = 1000;
  assert.equal(await cache.get(latest), "2026-12-03:hybrid:4", "TTL이 지나면 새로 받는다");
  gate = new Promise((r) => { release = r; });
  const a = cache.get({ date: "2026-12-04", method: "hybrid" }),
    b = cache.get({ date: "2026-12-04", method: "hybrid" }, true);
  release();
  assert.deepEqual(await Promise.all([a, b]), ["2026-12-04:hybrid:5", "2026-12-04:hybrid:5"], "진행 중인 같은 조건 요청은 공유");
  assert.equal(calls.length, 5);
});

test("keyed cache drops failures and keeps only the most recently used entries", async () => {
  let fail = true, calls = 0;
  const cache = keyedRequest(async (k: string) => { calls++; if (fail) throw new Error("down"); return k + calls; }, (k) => k, 1000, 2, () => 0);
  await assert.rejects(cache.get("a"), /down/);
  fail = false;
  assert.equal(await cache.get("a"), "a2", "실패는 저장하지 않는다");
  assert.equal(await cache.get("b"), "b3");
  assert.equal(await cache.get("a"), "a2", "최근에 쓴 키");
  assert.equal(await cache.get("c"), "c4");
  assert.equal(await cache.get("a"), "a2", "a는 남고");
  assert.equal(await cache.get("b"), "b5", "가장 오래 안 쓴 b가 지워졌다");
  cache.clear();
  assert.equal(await cache.get("a"), "a6");
});

test("peek returns only a fresh stored value and never sends a request", async () => {
  let clock = 0, calls = 0;
  const cache = cachedRequest(async () => ++calls, 1000, () => clock);
  assert.equal(cache.peek(), undefined, "받기 전에는 없다");
  const pending = cache.get();
  assert.equal(cache.peek(), undefined, "진행 중인 요청은 저장값이 아니다");
  await pending;
  assert.equal(cache.peek(), 1);
  clock = 1000;
  assert.equal(cache.peek(), undefined, "유효기간이 지나면 없다");
  cache.invalidate();
  assert.equal(cache.peek(), undefined);
  assert.equal(calls, 1, "peek는 요청을 보내지 않는다");
});

test("keyed peek returns a fresh value per key without reordering or requesting", async () => {
  let clock = 0, calls = 0;
  const cache = keyedRequest(async (k: string) => `${k}${++calls}`, (k) => k, 1000, 2, () => clock);
  await cache.get("a");
  await cache.get("b");
  assert.equal(cache.peek("a"), "a1");
  assert.equal(cache.peek("c"), undefined);
  await cache.get("c"); // 최대 2개: peek가 a를 최근으로 옮기지 않으므로 a가 지워진다
  assert.equal(cache.peek("a"), undefined);
  assert.equal(cache.peek("b"), "b2");
  clock = 1000;
  assert.equal(cache.peek("b"), undefined, "유효기간이 지나면 없다");
  assert.equal(calls, 3, "peek는 요청을 보내지 않는다");
});
