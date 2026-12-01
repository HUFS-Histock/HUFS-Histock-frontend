import { test } from "node:test";
import assert from "node:assert/strict";
import { abortable, cachedRequest } from "./cachedRequest.ts";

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
