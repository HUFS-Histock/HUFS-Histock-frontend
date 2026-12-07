import { test } from "node:test";
import assert from "node:assert/strict";
import { METHOD_SECTIONS } from "./methodSections.ts";

test("the method page has five sections and keeps every earlier anchor reachable", () => {
  assert.deepEqual(
    METHOD_SECTIONS.map((s) => s.id),
    ["method-prep", "method-search", "method-multi", "method-risk", "method-after"],
  );
  assert.deepEqual(
    METHOD_SECTIONS.map((s) => s.label),
    ["데이터 수집 및 전처리", "유사 시장 분석", "AI 분석 구조", "위험 분석", "과거 유사 시장 이후 흐름"],
  );
  const anchors = METHOD_SECTIONS.flatMap((s) => [s.id, ...(s.aliases ?? [])]);
  assert.equal(new Set(anchors).size, anchors.length);
  // 이전 9개 절의 앵커(다른 화면·외부 링크)가 모두 남아 있다.
  for (const old of ["method-prep", "method-b2", "method-cnn", "method-hybrid", "method-multi", "method-risk", "method-after", "method-research", "method-validity"])
    assert.ok(anchors.includes(old), old);
});
