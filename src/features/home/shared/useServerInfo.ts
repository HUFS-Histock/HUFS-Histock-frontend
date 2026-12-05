import { useEffect, useState } from "react";
import type { Health, Methods } from "../../../lib/api";
import { healthCache, methodsCache } from "../../analysis/serverInfo";

/**
 * 홈·분석 방법에서 보여 줄 서버 정보(데이터 기준일, 분석 방식 설명). 분석 화면과 같은 캐시를 써서
 * 화면을 오가도 health·methods를 다시 보내지 않는다. 실패하면 예시 값만 보여 준다(자동 재시도 없음).
 */
export function useServerInfo() {
  // 이미 받아 둔 값이 있으면 첫 그림부터 쓴다(화면 전환 중에는 effect가 전환이 끝난 뒤 실행된다).
  const [health, setHealth] = useState<Health | null>(() => healthCache.peek() ?? null);
  const [methods, setMethods] = useState<Methods | null>(() => methodsCache.peek() ?? null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([healthCache.get(), methodsCache.get()]).then(
      ([h, m]) => {
        if (!active) return;
        setHealth(h);
        setMethods(m);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, []);
  return { health, methods, failed };
}
