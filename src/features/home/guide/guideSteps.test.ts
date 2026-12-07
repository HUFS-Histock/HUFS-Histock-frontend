import { test } from "node:test";
import assert from "node:assert/strict";
import { GUIDE_STEPS, stepIndexOf, stepNo } from "./guideSteps.ts";

test("the guide has five steps in the service order with unique anchors", () => {
  assert.equal(GUIDE_STEPS.length, 5);
  assert.deepEqual(
    GUIDE_STEPS.map((s) => s.id),
    ["ticker", "date", "chart", "compare", "indicators"],
  );
  const anchors = GUIDE_STEPS.flatMap((s) => [s.id, ...(s.aliases ?? [])]);
  assert.equal(new Set(anchors).size, anchors.length, "앵커와 별칭이 겹치지 않는다");
  assert.deepEqual(GUIDE_STEPS.map((_, i) => stepNo(i)), ["01", "02", "03", "04", "05"]);
});

test("anchors from the earlier 4-step and 10-step guides still point to the step with the same meaning", () => {
  // 4단계 가이드: spy(분석 화면 열기) → 종목 선택, chart, compare(과거와 나란히 비교), indicators(보조지표·근거)
  assert.equal(GUIDE_STEPS[stepIndexOf("spy")].id, "ticker");
  assert.equal(stepIndexOf("chart"), 2);
  assert.equal(stepIndexOf("compare"), 3);
  assert.equal(stepIndexOf("indicators"), 4);
  // 10단계 가이드에서 합쳐진 단계: 방식 → 기준일·방식, Top 5·겹쳐 보기·이후 20거래일 → 유사 시장 비교, 데이터 신뢰성 → 위험 지표·데이터 상태
  assert.equal(GUIDE_STEPS[stepIndexOf("method")].id, "date");
  for (const old of ["top5", "hover", "after"]) assert.equal(GUIDE_STEPS[stepIndexOf(old)].id, "compare");
  assert.equal(GUIDE_STEPS[stepIndexOf("reliability")].id, "indicators");
  assert.equal(stepIndexOf("nope"), -1);
});
