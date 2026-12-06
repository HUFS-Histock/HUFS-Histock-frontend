import { MethodSection } from "./MethodSection";

/**
 * AI src/models/encoders.py CNNEncoder(n_features=16, hidden=64, emb_dim=64, dilations=(1,2,4,8)) 그대로.
 * 블록 = x + Conv(GELU(Conv(GELU(x)))), Conv1d 커널 3·padding=dilation. 파라미터 seed당 104,064개(1,088 + 4×24,704 + 4,160).
 */
const LAYERS: [string, string][] = [
  ["입력", "20거래일 × 16개 특징"],
  ["입력 투영", "Linear 16 → 64 (날마다)"],
  ["잔차 팽창 합성곱 × 4", "Conv1d 커널 3 · 팽창 1·2·4·8 · GELU · 블록마다 2층"],
  ["시간축 최댓값 풀링", "20일 → 1"],
  ["출력 투영", "Linear 64 → 64"],
  ["임베딩", "64차원 벡터"],
];

/** 19-3 E7 CNN 딥러닝 분석. 학습 방식은 AI src/models/train.py(서비스 가중치 e7_cnn_w1_refit_s{0,1,2}). */
export default function CnnModel() {
  return (
    <MethodSection
      n={3}
      title="E7 CNN — 20거래일 패턴을 64차원으로"
      lead="CNN은 미래 주가나 수익률을 출력하지 않습니다. 20거래일 시장 창을 64개의 숫자(임베딩)로 바꾸는 표현 모델이며, 임베딩끼리의 코사인 유사도로 비슷한 과거를 찾습니다."
    >
      <figure className="cnn-arch-figure">
        <ol className="cnn-arch" data-testid="cnn-architecture" aria-label="E7 CNN 구조: 입력에서 임베딩까지">
          {LAYERS.map(([name, detail]) => (
            <li key={name}>
              <b>{name}</b>
              <span>{detail}</span>
            </li>
          ))}
        </ol>
        <figcaption>
          seed 하나당 파라미터 104,064개. 팽창(dilation)을 1·2·4·8로 넓혀 가까운 날과 먼 날의 관계를 함께 보며, 4단을 거친 수용 영역이 20일
          창 전체를 덮습니다. 마지막에 20일 중 가장 강한 반응만 남겨(최댓값 풀링) 날짜 위치와 관계없는 패턴 표현을 만듭니다.
        </figcaption>
      </figure>
      <div className="portal-rules">
        <article>
          <h3>학습 방식</h3>
          <dl className="portal-facts stacked">
            <dd>
              <span>대조 학습 (NT-Xent, 온도 0.1)</span>
              <b>
                같은 창에 작은 잡음·크기 변화·일부 날짜/특징 가리기를 준 보기와 ±3거래일 옆 창을 ‘같은 국면’으로 가깝게, 다른 시기의 창은 멀게
                배웁니다. 20거래일 안쪽 창은 사실상 같은 시기라 ‘다른 것’으로 보지 않습니다.
              </b>
            </dd>
            <dd>
              <span>위험 보조 목표 (가중치 1)</span>
              <b>
                임베딩 위에 작은 헤드를 붙여 이후 20거래일 로그 변동성과 급락 여부도 맞히게 해, 위험과 관련된 차이에 민감하게 만듭니다. 정답은
                학습 구간 안에서 끝나는 결과만 쓰고, 검색할 때는 헤드를 버리고 임베딩만 씁니다.
              </b>
            </dd>
            <dd>
              <span>데이터와 학습 기간</span>
              <b>
                SPY 2008~2018로 학습하고 2019~2021 검증 오차로 설정과 학습 길이를 고른 뒤, 같은 설정으로 2021년 말까지 다시 학습했습니다(25
                epoch, 검증 실험의 seed별 최고 epoch 중앙값). 이 가중치는 고정이며 종목별 재학습·미세조정은 하지 않습니다.
              </b>
            </dd>
          </dl>
        </article>
        <article>
          <h3>검색에 쓰는 방식</h3>
          <dl className="portal-facts stacked">
            <dd>
              <span>seed 3개 평균</span>
              <b>
                seed 0·1·2로 학습한 모델 3개가 각자 임베딩을 만들고, 모델마다 코사인 유사도를 구해 평균합니다. 모델 하나의 우연한 차이에
                결과가 덜 흔들리게 하기 위해서입니다.
              </b>
            </dd>
            <dd>
              <span>종목별 임베딩</span>
              <b>
                같은 가중치에 SPY의 [20 × 16] 입력을 넣으면 SPY 임베딩, QQQ 입력을 넣으면 QQQ 임베딩이 나옵니다. 가중치는 AI 서버가 한 번만
                읽어 두 종목이 함께 씁니다.
              </b>
            </dd>
            <dd>
              <span>분석 방식</span>
              <b>‘CNN 패턴’은 이 유사도만, ‘하이브리드’는 B2와 섞어 씁니다.</b>
            </dd>
          </dl>
          <p>2021년까지의 데이터로 학습했으므로, 그 이전 날짜의 결과는 당시 실시간으로 만든 예측이 아닙니다.</p>
        </article>
      </div>
    </MethodSection>
  );
}
