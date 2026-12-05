import { test } from "node:test";
import assert from "node:assert/strict";
import type { DataQuality, Health, InputsAsOf } from "../../lib/api.ts";
import { featureObsDate, observationNote, qualityNotice, timeText } from "./dataQuality.ts";

const series = (lag: number, status: "ok" | "delayed" | "stale" = lag === 0 ? "ok" : "delayed") => [
  { key: "vix", label: "VIX", obs_date: lag ? "2026-12-02" : "2026-12-03", lag, allowed: 2, status },
  { key: "vix3m", label: "VIX3M", obs_date: lag ? "2026-12-01" : "2026-12-03", lag: lag ? 2 : 0, allowed: 2, status },
];
const quality = (q: Partial<DataQuality>): DataQuality => ({
  status: "ok", active_data_date: "2026-12-03", update_result: "success", last_attempt_at: "2026-12-04T08:31:02",
  last_success_at: "2026-12-04T08:31:02", candidate_data_date: null, reasons: [], stale_inputs: [], series: series(0), cpi: null, ...q,
});
const health = (q: DataQuality | null, stale = false): Health => ({
  status: "ok", date_start: "2008-03-28", date_end: "2026-12-03", data_date: "2026-12-03", stale,
  business_days_behind: stale ? 4 : 0, data_quality: q,
});

test("normal posting delay is not a warning; held, degraded, stale and partial updates are distinguished", () => {
  assert.equal(qualityNotice(null), null);
  assert.equal(qualityNotice(health(null)), null, "이전 AI: 안내 없음");
  assert.equal(qualityNotice(health(quality({}))), null);
  assert.equal(qualityNotice(health(quality({ status: "delayed", series: series(1) }))), null, "정상 게시 지연은 경고하지 않는다");
  const held = qualityNotice(health(quality({
    status: "held", update_result: "held", candidate_data_date: "2026-12-04", last_attempt_at: "2026-12-05T08:31:00",
    reasons: [{ code: "STALE_INPUTS", message: "허용 지연 초과: VIX 2026-12-01(3거래일 지연, 허용 2)" }],
  })))!;
  assert.equal(held.kind, "held");
  assert.equal(held.level, "warning");
  assert.match(held.body, /마지막 정상 데이터\(2026-12-03\)/);
  assert.match(held.body, /보류된 데이터 2026-12-04/);
  assert.match(held.body, /2026-12-05 08:31/);
  assert.deepEqual(held.details, ["허용 지연 초과: VIX 2026-12-01(3거래일 지연, 허용 2)"]);
  const degraded = qualityNotice(health(quality({ status: "degraded", stale_inputs: ["vix", "cpi"], series: series(18, "stale") })))!;
  assert.equal(degraded.kind, "degraded");
  assert.match(degraded.body, /VIX·물가\(CPI\)/);
  const stale = qualityNotice(health(quality({ status: "delayed" }), true))!;
  assert.equal(stale.kind, "stale");
  assert.match(stale.body, /4거래일 지연/);
  const partial = qualityNotice(health(quality({
    status: "delayed", update_result: "partial", reasons: [{ code: "FRED_FETCH_FAILED", message: "경제 지표(FRED) 수집 실패" }],
  })))!;
  assert.equal(partial.kind, "partial");
  assert.equal(partial.level, "info");
  assert.equal(timeText("2026-12-05T08:31:00.123456"), "2026-12-05 08:31");
});

test("observation notes group late series by date and never call a previous value the day's close", () => {
  const asof = (s: InputsAsOf["series"]): InputsAsOf => ({
    date: "2026-12-03", status: "delayed", series: s, cpi: { ref_month: "2026-09", release: "2026-10-14" },
    features: { vix: s[0].obs_date, rv20: "2026-12-03", cpi: "2026-10-14", vix_ratio: "2026-12-01" },
  });
  assert.equal(observationNote(null), null);
  assert.equal(observationNote(asof(series(0))), null);
  const delayed = observationNote(asof(series(1)))!;
  assert.equal(delayed.level, "info");
  assert.equal(delayed.text, "VIX 2026-12-02 · VIX3M 2026-12-01 관측값 사용 (정상 게시 지연: FRED에 다음 날 게시되어 2026-12-03 값이 아직 없음)");
  const sameDay = observationNote(asof(series(1).map((s) => ({ ...s, obs_date: "2026-12-02" }))))!;
  assert.match(sameDay.text, /^VIX·VIX3M 2026-12-02 관측값/);
  const stale = observationNote(asof(series(5, "stale")))!;
  assert.equal(stale.level, "warning");
  assert.match(stale.text, /허용 지연을 넘은/);
  const a = asof(series(1));
  assert.equal(featureObsDate(a, "vix"), "2026-12-02");
  assert.equal(featureObsDate(a, "rv20"), null, "그날 값이면 따로 적지 않는다");
  assert.equal(featureObsDate(a, "cpi"), null, "물가는 발표일로 따로 표시");
  assert.equal(featureObsDate(null, "vix"), null);
});
