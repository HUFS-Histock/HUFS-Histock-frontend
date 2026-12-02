import { analysisExample } from "../shared/analysisExample";

export default function MethodIntro() {
  return (
    <section className="bg-surface">
      <div className="mx-auto w-[90%] max-w-348 grid gap-8 py-10 sm:py-13 lg:grid-cols-[1fr_minmax(20rem,32%)] lg:items-center lg:gap-12">
        <div>
          <p className="text-sm font-bold text-accent">HOW IT WORKS</p>
          <h1 className="mt-5 text-[clamp(1.9rem,4vw,3.15rem)] leading-[1.36] font-extrabold tracking-tight">
            미래를 단정하지 않고,
            <br />
            과거의 맥락을 살펴봅니다.
          </h1>
          <p className="mt-5 leading-relaxed text-copy">
            지금과 비슷했던 시장은 이후에 어떻게 움직였을까요?
            <br />
            히스톡은 과거 사례의 흐름과 리스크를 함께 보여줍니다.
          </p>
        </div>
        <aside className="rounded-xl bg-white p-6 sm:p-7">
          <h2 className="text-lg font-bold">분석의 기준</h2>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 text-sm sm:gap-x-8">
            <dt className="text-muted">분석 입력</dt>
            <dd>배당·분할 보정 일별 데이터</dd>
            <dt className="text-muted">비교 구간</dt>
            <dd className="font-semibold">기준일까지 20거래일</dd>
            <dt className="text-muted">표시 사례</dt>
            <dd>상위 최대 5개 · 위험 통계 최대 10개</dd>
            <dt className="text-muted">분석 예시</dt>
            <dd>{analysisExample.label}</dd>
          </dl>
        </aside>
      </div>
    </section>
  );
}
