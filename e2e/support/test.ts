import { test as base, expect } from "@playwright/test";
import type { APIRequestContext, Response } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * 실제 백엔드 요청 제한을 지키는 공통 test (Phase 15: Phase 13-D의 테스트 쪽 간격 관리를 모든 spec으로 확장).
 *
 * 로컬 실행 백엔드는 운영과 같은 요청 제한(같은 주소 기준 토큰 통: 검색 순간 20·분당 60, 시세 순간 40·분당 120,
 * /api 전체 순간 100·분당 300 — 세 통 모두 비었다가 다시 차는 데 20초)을 쓴다. 실제 사용자는 새 기준일 하나에 시세 약 6건이라
 * 닿지 않지만, 테스트는 한 주소에서 몇 초 사이에 여러 날짜를 연달아 분석한다. 서비스 제한은 그대로 두고 테스트가 맞춘다.
 *
 * - 실제 서버에 닿은 요청(route.fulfill로 흉내 낸 응답은 제외)을 세어 세 통의 남은 몫을 추정하고, 각 테스트 전에 통이
 *   다시 찰 때까지만 기다린다(흉내 응답만 쓰는 테스트는 기다리지 않음). 추정치는 저장소 밖 임시 파일(남은 몫과 시각만)에
 *   이어 적어, 실패 뒤 worker가 바뀌거나 실행을 바로 다시 해도 이어서 센다.
 * - 각 테스트가 실제 서버에서 429를 한 번도 받지 않았는지 확인한다. 받으면 화면 단언과 별개로 실패시킨다
 *   → 정상 시세를 보여야 할 테스트가 요청 제한 때문에 대체 차트로 바뀐 채 통과하지 않는다. 429·장애 때의 대체 표시는
 *   route로 흉내 낸 응답을 쓰는 전용 테스트(prices·analysis-requests·data-quality·app spec)가 따로 검증한다.
 * - HISTOCK_RATE_REFILL_MS: 통이 다시 차는 시간(기본 20000). 요청 제한을 끈 테스트 백엔드에서는 0(기다리지 않음, 429 검사는 유지).
 */
export const REFILL_MS = Number(process.env.HISTOCK_RATE_REFILL_MS ?? 20000);

type Bucket = { name: string; burst: number; tokens: number; at: number; applies: (path: string) => boolean };
const buckets: Bucket[] = [
  { name: "search", burst: 20, tokens: 20, at: Date.now(), applies: (p) => p === "/api/v1/analysis/search" },
  { name: "prices", burst: 40, tokens: 40, at: Date.now(), applies: (p) => p === "/api/v1/prices" },
  { name: "api", burst: 100, tokens: 100, at: Date.now(), applies: (p) => p.startsWith("/api/") },
];

// 남은 몫·시각만 적는다(요청 주소·응답 값 없음). 실패 뒤 새 worker·연달아 한 실행에서도 이어서 센다.
const STATE_FILE = join(tmpdir(), "histock-e2e-rate-buckets.json");
try {
  const saved = JSON.parse(readFileSync(STATE_FILE, "utf8")) as Record<string, { tokens: number; at: number }>;
  for (const b of buckets) {
    const v = saved[b.name];
    if (v && Number.isFinite(v.tokens) && Number.isFinite(v.at) && v.at <= Date.now()) Object.assign(b, { tokens: v.tokens, at: v.at });
  }
} catch {
  /* 처음 실행: 가득 찬 통으로 시작 */
}
function saveBuckets() {
  try {
    writeFileSync(STATE_FILE, JSON.stringify(Object.fromEntries(buckets.map((b) => [b.name, { tokens: b.tokens, at: b.at }]))));
  } catch {
    /* 기록 실패는 간격만 덜 정확해질 뿐(429 검사는 그대로) */
  }
}

function refill(b: Bucket, now: number) {
  b.tokens = REFILL_MS > 0 ? Math.min(b.burst, b.tokens + ((now - b.at) * b.burst) / REFILL_MS) : b.burst;
  b.at = now;
}

/** 실제 서버에 닿은 요청 하나를 해당 통에서 뺀다. */
export function recordServerRequest(url: string) {
  const path = new URL(url, "http://local").pathname;
  const now = Date.now();
  for (const b of buckets) {
    if (!b.applies(path)) continue;
    refill(b, now);
    b.tokens -= 1;
  }
}

/** 세 통이 모두 다시 찰 때까지 남은 시간(ms). */
export function refillWaitMs(): number {
  if (REFILL_MS <= 0) return 0;
  const now = Date.now();
  return Math.max(0, ...buckets.map((b) => {
    refill(b, now);
    return Math.ceil(((b.burst - b.tokens) * REFILL_MS) / b.burst);
  }));
}

function countingRequest(request: APIRequestContext, limited: string[]): APIRequestContext {
  const wrap = (fn: (url: string, options?: object) => Promise<import("@playwright/test").APIResponse>) =>
    async (url: string, options?: object) => {
      recordServerRequest(url);
      const r = await fn(url, options);
      if (r.status() === 429) limited.push(new URL(r.url()).pathname);
      return r;
    };
  return new Proxy(request, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof value === "function" && ["get", "post", "put", "patch", "delete", "head", "fetch"].includes(String(prop)))
        return wrap(value.bind(target));
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

export const test = base.extend<{ rateGuard: void; limitedResponses: string[] }>({
  // Playwright 고정 장치는 첫 인자를 객체 분해로 받아야 한다(의존하는 고정 장치 없음)
  // oxlint-disable-next-line no-empty-pattern
  limitedResponses: async ({}, use) => {
    await use([]);
  },
  request: async ({ request, limitedResponses }, use) => {
    await use(countingRequest(request, limitedResponses));
  },
  rateGuard: [
    async ({ context, limitedResponses }, use, testInfo) => {
      const wait = refillWaitMs();
      if (wait > 0) {
        testInfo.setTimeout(testInfo.timeout + wait);
        await new Promise((resolve) => setTimeout(resolve, wait));
      }
      const pending: Promise<void>[] = [];
      const onResponse = (r: Response) => {
        if (!new URL(r.url()).pathname.startsWith("/api/")) return;
        // route.fulfill로 흉내 낸 응답은 서버 주소가 없다 → 세지 않고 429 검사에서도 뺀다
        pending.push(r.serverAddr().then((addr) => {
          if (!addr) return;
          recordServerRequest(r.url());
          if (r.status() === 429) limitedResponses.push(new URL(r.url()).pathname);
        }).catch(() => undefined));
      };
      context.on("response", onResponse);
      await use();
      context.off("response", onResponse);
      await Promise.all(pending);
      saveBuckets();
      expect(limitedResponses, `실제 서버에서 요청 제한(429)을 받았습니다: ${limitedResponses.join(", ")}. ` +
        "테스트 간격(HISTOCK_RATE_REFILL_MS)을 확인하세요(서비스 제한은 완화하지 않음).").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
