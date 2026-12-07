import type { Health } from "../../lib/api";
import { qualityNotice } from "./dataQuality";

/**
 * AI 데이터 신뢰성 안내: 갱신 보류·입력이 오래됨·데이터 지연(경고), 수집 일부 실패(안내). 정상 게시 지연은 관측일 설명으로 따로 보여 준다.
 * 화면과 함께 그려지는 보조 설명이라 실시간 알림 영역(status·alert)이 아니라 note로 둔다(로딩·오류 안내와 섞이지 않게).
 */
export function DataQualityNotice({ health }: { health: Health | null }) {
  const notice = qualityNotice(health);
  if (!notice) return null;
  return (
    <div className={`notice data-notice ${notice.level}`} role="note" data-testid="data-quality-notice" data-kind={notice.kind}>
      <b>{notice.title}</b> · {notice.body}
      {notice.details.length > 0 && (
        <ul>
          {notice.details.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
