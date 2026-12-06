import { test } from "node:test";
import assert from "node:assert/strict";
import { GUIDE_STEPS, stepIndexOf, stepNo } from "./guideSteps.ts";

test("the guide has ten steps in the service order with unique anchors", () => {
  assert.equal(GUIDE_STEPS.length, 10);
  assert.deepEqual(
    GUIDE_STEPS.map((s) => s.id),
    ["ticker", "date", "method", "chart", "top5", "hover", "compare", "after", "indicators", "reliability"],
  );
  const anchors = GUIDE_STEPS.flatMap((s) => [s.id, ...(s.aliases ?? [])]);
  assert.equal(new Set(anchors).size, anchors.length, "앵커와 별칭이 겹치지 않는다");
  assert.deepEqual(GUIDE_STEPS.map((_, i) => stepNo(i)), ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10"]);
});

test("anchors linked before the ten-step guide still point to the step with the same meaning", () => {
  // 이전 4단계 가이드의 앵커: spy(분석 화면 열기) → 종목 선택, chart, compare(과거와 나란히 비교), indicators(보조지표·근거)
  assert.equal(GUIDE_STEPS[stepIndexOf("spy")].id, "ticker");
  assert.equal(stepIndexOf("chart"), 3);
  assert.equal(stepIndexOf("compare"), 6);
  assert.equal(stepIndexOf("indicators"), 8);
  assert.equal(stepIndexOf("nope"), -1);
});
