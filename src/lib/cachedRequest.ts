/**
 * 서버 정보 요청 캐시: 유효기간(TTL) 동안 성공한 응답을 재사용하고, 진행 중인 같은 요청은 공유한다.
 * - 실패는 저장하지 않는다(다음 호출이 다시 요청한다).
 * - 공유 요청은 개별 호출의 취소와 무관하게 끝까지 진행한다(React StrictMode의 effect 재실행이 같은 요청을 이어받음).
 *   호출 쪽은 abortable()로 기다림만 취소한다.
 */
export function cachedRequest<T>(fetcher: () => Promise<T>, ttlMs: number, now: () => number = Date.now) {
  let value: { data: T; at: number } | null = null;
  let inflight: Promise<T> | null = null;
  return {
    /** force=true면 저장된 값을 무시하고 새로 받는다(진행 중인 요청이 있으면 그것을 공유). */
    get(force = false): Promise<T> {
      if (!force && value && now() - value.at < ttlMs) return Promise.resolve(value.data);
      if (inflight) return inflight;
      const request = fetcher().then((data) => {
        value = { data, at: now() };
        return data;
      });
      inflight = request;
      const clear = () => {
        if (inflight === request) inflight = null;
      };
      request.then(clear, clear);
      return request;
    },
    /** 저장된 값을 버린다(진행 중 요청은 그대로). */
    invalidate() {
      value = null;
    },
  };
}

/** promise를 기다리되 signal이 취소되면 AbortError로 즉시 끝낸다(promise 자체는 취소하지 않음). */
export function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new DOMException("Aborted", "AbortError"));
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException("Aborted", "AbortError"));
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      },
    );
  });
}
