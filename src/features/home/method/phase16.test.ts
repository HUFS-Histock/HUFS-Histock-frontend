import assert from "node:assert/strict";
import test from "node:test";
import { PHASE16, phase16Verdict } from "./phase16.ts";
import { SUPPORTED_TICKERS, TICKER_DATA } from "../shared/supportedTickers.ts";

test("Phase 16 판정 표시는 사전 등록 규칙과 같고, 채택 종목만 지원 목록에 있다", () => {
  for (const s of PHASE16.stocks) {
    assert.equal(phase16Verdict(s), s.verdict, s.ticker);
    assert.ok(s.d1.lo <= s.d1.diff && s.d1.diff <= s.d1.hi && s.d1.hi <= s.d1.bonfHi, `${s.ticker} CI 순서`);
    const listed = (SUPPORTED_TICKERS as readonly string[]).includes(s.ticker);
    assert.equal(listed, s.verdict === "채택", `${s.ticker} 지원 목록 = 채택 여부`);
  }
  assert.deepEqual(
    PHASE16.stocks.filter((s) => s.verdict === "채택").map((s) => s.ticker),
    ["NVDA"],
  );
  // 채택은 Bonferroni 상한도 마진 아래여야 한다(실패 조건 목록과 일치)
  for (const s of PHASE16.stocks.filter((x) => x.verdict === "채택")) assert.ok(s.d1.bonfHi < PHASE16.margin);
});

test("설명용 데이터 범위: QQQ·NVDA는 같은 원자료·분석·HAR-X 시작일(문구가 두 종목을 함께 적음)", () => {
  for (const k of ["raw", "windows", "harx"] as const) assert.equal(TICKER_DATA.QQQ[k], TICKER_DATA.NVDA[k], k);
  assert.ok(TICKER_DATA.NVDA.firstCase < TICKER_DATA.NVDA.fullNeighbors && TICKER_DATA.NVDA.fullNeighbors < TICKER_DATA.NVDA.harx);
});
