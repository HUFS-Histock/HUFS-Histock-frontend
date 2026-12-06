import type { CSSProperties } from "react";
import { MethodSection } from "./MethodSection";
import { PHASE14 as P, signed, verdict } from "./phase14";
import { PHASE16 } from "./phase16";

/** 숲 그림(forest plot)의 가로축 범위: 모든 CI 하한(−0.0577)과 허용 한계(+0.010)를 담는다. */
const AXIS = { min: -0.06, max: 0.02 };
const TICKS = [-0.06, -0.04, -0.02, 0, 0.02];
const pos = (v: number) => `${(((v - AXIS.min) / (AXIS.max - AXIS.min)) * 100).toFixed(2)}%`;

/** 연구 기간 막대(연 단위 축 2005~2027). 서비스 최신일은 바뀌므로 넣지 않는다. */
const YEARS = { min: 2005, max: 2027 };
const yearPos = (y: number) => ((y - YEARS.min) / (YEARS.max - YEARS.min)) * 100;
const SPANS: { label: string; detail: string; from: number; to: number; kind: "data" | "train" | "select" | "eval" }[] = [
  { label: "QQQ·NVDA 원자료", detail: "2005-01-03부터", from: 2005, to: 2027, kind: "data" },
  { label: "서비스 분석 기간", detail: "2008-03-28부터(SPY·QQQ·NVDA)", from: 2008.24, to: 2027, kind: "data" },
  { label: "CNN 학습", detail: "SPY 2008~2021(2019~2021은 설정 선택용 검증 후 재학습)", from: 2008, to: 2022, kind: "train" },
  { label: "설정 선택", detail: "2014~2021 롤링 검증(λ·HAR-X 입력)", from: 2014, to: 2022, kind: "select" },
  { label: "독립 평가", detail: `${P.evalStart} ~ ${P.evalEnd} · ${P.evalDays.toLocaleString()}일`, from: 2022, to: 2026.84, kind: "eval" },
];

/** 5절 연구 결과와 한계(Phase 14 QQQ + Phase 16 개별 주식 + 타당성): 요약·기간·한계는 펼쳐 두고, 세부 수치는 접어 둔다. */
export default function ResearchResult() {
  const main = verdict(P.d1.hi);
  return (
    <MethodSection
      n={5}
      title="연구 결과와 한계"
      note="Phase 14·16 · 결과 확인 전 판정 기준 고정"
      lead="SPY로 학습한 CNN을 다시 학습하지 않고 다른 종목에 써도 되는지, 판정 기준을 먼저 고정한 뒤 2022년 이후 구간에서 확인했습니다(QQQ는 Phase 14, 개별 주식은 Phase 16)."
    >
      <dl className="research-cards" data-testid="phase14-summary">
        <div>
          <dt>QQQ 판정</dt>
          <dd>
            <b>{main.nonInferior ? "비열등 기준 채택" : "기준 미달"}</b>
            <span>하이브리드가 B2보다 크게 나쁘지 않다(차이의 95% CI 상한 &lt; +0.010).</span>
          </dd>
        </div>
        <div>
          <dt>B2보다 낫다는 근거</dt>
          <dd>
            <b>{main.superior ? "입증" : "입증되지 않음"}</b>
            <span>평균 오차는 낮았지만 CI가 0을 포함합니다. SPY도 같습니다.</span>
          </dd>
        </div>
        <div>
          <dt>여유</dt>
          <dd>
            <b>경계선</b>
            <span>CI 상한이 한계에 가깝고, 부트스트랩 블록을 40·60일로 늘리면 한계를 넘습니다.</span>
          </dd>
        </div>
      </dl>
      <article data-testid="phase16-summary">
        <h3>개별 주식 확장 (Phase 16)</h3>
        <div className="table-scroll">
          <table className="portal-table research-table" data-testid="phase16-table">
            <caption>
              개별 주식 4개 판정 · {PHASE16.evalStart} ~ {PHASE16.evalEnd} · 하이브리드 − B2 변동성 오차 차이(음수면 하이브리드가 정확)
            </caption>
            <thead>
              <tr>
                <th scope="col">종목</th>
                <th scope="col">판정</th>
                <th scope="col">차이 [95% CI]</th>
                <th scope="col">통과하지 못한 조건</th>
              </tr>
            </thead>
            <tbody>
              {PHASE16.stocks.map((s) => (
                <tr key={s.ticker} data-verdict={s.verdict}>
                  <th scope="row">{s.ticker}</th>
                  <td>{s.verdict === "채택" ? "채택 · 지원" : `${s.verdict} · 미지원`}</td>
                  <td>
                    {signed(s.d1.diff)} [{signed(s.d1.lo)}, {signed(s.d1.hi)}]
                  </td>
                  <td>{s.failed.length ? s.failed.join(", ") : "없음"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="method-bullets">
          <li>
            모든 조건(비열등·블록 길이 강건성·CNN이 무작위보다 나음·과거 평균보다 나음·HAR-X·급락 확률)을 통과한 NVDA만 지원 목록에 올렸습니다. 종목이 4개라
            주 판정은 보정한 98.75% CI로 확인했습니다.
          </li>
          <li>
            네 종목은 현재 크게 성장한 대형주라 선택 편향이 있고, NVDA 결과를 개별 주식 일반으로 넓히지 않습니다. NVDA는 2022년 이후 20거래일 안 5% 급락이{" "}
            {Math.round(PHASE16.nvdaCrashRate * 1000) / 10}%의 날에 일어나, 공통 5% 기준의 급락 확률은 정보가 적습니다.
          </li>
        </ul>
      </article>
      <figure className="research-timeline" aria-labelledby="research-timeline-cap">
        <figcaption id="research-timeline-cap">서비스 데이터 기간과 모델 평가 기간</figcaption>
        <ol>
          {SPANS.map((s) => (
            <li key={s.label} data-kind={s.kind}>
              <span className="rt-label">
                <b>{s.label}</b> {s.detail}
              </span>
              <span className="rt-track" aria-hidden="true">
                <i style={{ left: `${yearPos(s.from)}%`, width: `${yearPos(s.to) - yearPos(s.from)}%` }} />
              </span>
            </li>
          ))}
        </ol>
        <div className="rt-axis" aria-hidden="true">
          {[2005, 2010, 2015, 2020, 2025].map((y) => (
            <span key={y} style={{ left: `${yearPos(y)}%` }}>
              {y}
            </span>
          ))}
        </div>
        <p className="research-note">서비스는 2008년 3월부터 분석하지만, CNN을 누수 없이 평가할 수 있는 구간은 2022년 이후뿐입니다.</p>
      </figure>
      <div className="portal-rules">
        <article data-testid="phase14-limits">
          <h3>결과를 읽을 때의 한계</h3>
          <ul className="method-bullets">
            <li>하이브리드의 이점은 2022년 고변동성 구간에 몰려 있고, VIX 15 미만에서는 B2가 더 정확했습니다.</li>
            <li>QQQ는 SPY와 일간 수익률 상관이 {P.correlation}으로 높아 옮기기 쉬운 사례였습니다. 개별 주식은 위 표처럼 종목마다 따로 평가했습니다.</li>
            <li>급락 확률은 2022년 이후 실제 비율보다 낮게 나왔고, 이웃의 수익률 범위는 과거 전체 분포보다 정확하지 않았습니다.</li>
            <li>CNN은 2021년까지 학습한 고정 모델이라, 그 이전 날짜의 결과는 당시의 실시간 예측이나 누수 없는 백테스트가 아닙니다.</li>
          </ul>
        </article>
        <article>
          <h3>미래 정보 차단</h3>
          <ul className="method-bullets">
            <li>입력은 그날 알 수 있었던 값만, 과거 사례는 이후 결과가 기준일 전에 끝난 날만 씁니다.</li>
            <li>HAR-X 계수와 급락 기준률은 기준일까지 결과가 확정된 날로만 계산합니다.</li>
            <li>λ·HAR-X 입력은 2021년까지 구간에서 고르고, 2022년 이후는 평가에만 썼습니다.</li>
          </ul>
        </article>
      </div>
      <details className="research-details" data-testid="phase14-details">
        <summary>
          Phase 14 세부 수치 보기 <small>판정 수치 · 블록 길이 민감도 · VIX 국면 · λ · HAR-X</small>
        </summary>
        <div className="research-body">
          <h3>주 판정과 보조 비교 · 평가 기간 {P.evalStart} ~ {P.evalEnd}</h3>
          <div className="table-scroll">
            <table className="portal-table research-table" data-testid="phase14-table">
              <caption>Phase 14 판정 수치(변동성 오차 차이, 음수면 앞쪽이 더 정확)</caption>
              <thead>
                <tr>
                  <th scope="col">비교</th>
                  <th scope="col">차이</th>
                  <th scope="col">95% CI</th>
                  <th scope="col">해석</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">QQQ 하이브리드 − B2 (주 판정)</th>
                  <td>{signed(P.d1.diff)}</td>
                  <td>
                    [{signed(P.d1.lo)}, {signed(P.d1.hi)}]
                  </td>
                  <td>상한 &lt; +0.010 → 비열등 채택 · p = {P.d1.p.toFixed(2)}, 우월성 미입증</td>
                </tr>
                <tr>
                  <th scope="row">SPY 하이브리드 − B2 (참고)</th>
                  <td>{signed(P.spy.diff)}</td>
                  <td>
                    [{signed(P.spy.lo)}, {signed(P.spy.hi)}]
                  </td>
                  <td>CI가 0을 포함</td>
                </tr>
                <tr>
                  <th scope="row">전이 손실 (QQQ − SPY 차이)</th>
                  <td>{signed(P.transfer.diff)}</td>
                  <td>
                    [{signed(P.transfer.lo)}, {signed(P.transfer.hi)}]
                  </td>
                  <td>QQQ에서 이점이 줄었다는 근거 없음</td>
                </tr>
                <tr>
                  <th scope="row">CNN − 무작위 임베딩</th>
                  <td>{signed(P.e7VsRandom.diff)}</td>
                  <td>
                    [{signed(P.e7VsRandom.lo)}, {signed(P.e7VsRandom.hi)}]
                  </td>
                  <td>CNN 표현이 QQQ에서도 의미 있음</td>
                </tr>
                <tr>
                  <th scope="row">급락 확률 Brier: 서비스 결합 − 과거 평균</th>
                  <td>{signed(P.crashBrier.diff)}</td>
                  <td>
                    [{signed(P.crashBrier.lo)}, {signed(P.crashBrier.hi)}]
                  </td>
                  <td>과거 평균보다 나음 · 보정은 약함</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="research-note">
            평균 변동성 오차: 하이브리드 {P.scores.hybrid.toFixed(4)} · CNN 단독 {P.scores.e7.toFixed(4)} · B2 {P.scores.b2.toFixed(4)}. CI는 20거래일
            블록 부트스트랩입니다. 2022년 이후 QQQ 실제 급락 비율은 43.6%였고 결합 확률은 이보다 낮았습니다. 이웃 수익률 10~90 백분위 범위가 실제
            결과를 포함한 비율은 66.6%(명목 80%)였습니다.
          </p>

          <h3>부트스트랩 블록 길이 민감도 (사후 분석, 판정에 쓰지 않음)</h3>
          <figure className="forest" data-testid="phase14-forest">
            <figcaption>
              하이브리드 − B2 차이 {signed(P.d1.diff)}의 95% CI. 점선은 0(차이 없음), 진한 선은 허용 한계 +0.010입니다. 막대가 허용 한계 왼쪽에서
              끝나면 비열등입니다.
            </figcaption>
            <div className="forest-plot">
              <ul>
                {P.blocks.map((b) => {
                  const pass = verdict(b.hi).nonInferior;
                  const style = { "--lo": pos(b.lo), "--hi": pos(b.hi), "--mid": pos(P.d1.diff) } as CSSProperties;
                  return (
                    <li key={b.block} data-pass={pass} data-pre={b.preregistered} title={`블록 ${b.block}일 · [${signed(b.lo)}, ${signed(b.hi)}]`}>
                      <span className="forest-label">
                        {b.block}일{b.preregistered ? " · 사전 등록" : ""}
                      </span>
                      <span className="forest-track" style={style} aria-hidden="true">
                        <i className="forest-ci" />
                        <i className="forest-dot" />
                      </span>
                      <span className="forest-value">
                        상한 {signed(b.hi)} · {pass ? "한계 안" : "한계 초과"}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <div className="forest-guides" aria-hidden="true">
                <i className="forest-zero" style={{ left: pos(0) }} />
                <i className="forest-margin" style={{ left: pos(P.margin) }} />
              </div>
              <div className="forest-axis" aria-hidden="true">
                {TICKS.map((t) => (
                  <span key={t} style={{ left: pos(t) }}>
                    {signed(t, 2)}
                  </span>
                ))}
              </div>
            </div>
          </figure>

          <h3>VIX 국면별 변동성 오차 (QQQ, 낮을수록 좋음)</h3>
          <div className="table-scroll">
            <table className="portal-table research-table" data-testid="phase14-regimes">
              <caption>VIX 국면별 평균 변동성 오차</caption>
              <thead>
                <tr>
                  <th scope="col">국면</th>
                  <th scope="col">일수</th>
                  <th scope="col">B2</th>
                  <th scope="col">CNN 단독</th>
                  <th scope="col">하이브리드</th>
                </tr>
              </thead>
              <tbody>
                {P.regimes.map((r) => {
                  const best = Math.min(r.b2, r.e7, r.hybrid);
                  const cell = (v: number) => <td className={v === best ? "research-best" : undefined}>{v.toFixed(4)}{v === best ? " · 최저" : ""}</td>;
                  return (
                    <tr key={r.label}>
                      <th scope="row">{r.label}</th>
                      <td>{r.n}</td>
                      {cell(r.b2)}
                      {cell(r.e7)}
                      {cell(r.hybrid)}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="research-note">
            해별 하이브리드 − B2: 2022 −0.121 · 2023 +0.022 · 2024 −0.006 · 2025 −0.016 · 2026 +0.007. 평균 우위의 대부분이 2022년에서 나왔습니다.
          </p>

          <h3>λ와 HAR-X 입력 선택</h3>
          <ul className="method-bullets">
            <li>
              λ {"{0, 0.25, 0.5, 0.75, 1}"}은 2014~2021 검증 구간에서만 비교했습니다. QQQ 최적값(0)의 개선 폭이 0.0045로 사전 기준 0.005에 못 미치고
              8개 연도 중 4개 연도에서만 나아, 공통 λ = 0.25를 유지했습니다. 평가 구간에서 λ = 0.5가 가장 낮았던 것은 설명용 관찰이며 선택에 쓰지
              않았습니다.
            </li>
            <li>
              HAR-X 변동성지수 입력은 같은 롤링 검증 오차로 VXN {P.harxRolling.vxn.toFixed(4)} · VXN+VIX {P.harxRolling.both.toFixed(4)} · VIX{" "}
              {P.harxRolling.vix.toFixed(4)} 중 VXN을 골랐습니다.
            </li>
            <li>
              출처: AI 연구 보고서 reports/phase14/REPORT.md (사전 등록 파일 해시 기록). 화면의 수치는 고정된 연구 결과이며 서버가 매번 계산하는 값이
              아닙니다.
            </li>
          </ul>
        </div>
      </details>
    </MethodSection>
  );
}
