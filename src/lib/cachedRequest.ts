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
    /**
     * 유효기간 안의 저장값을 요청 없이 바로 돌려준다(없으면 undefined).
     * 화면 전환(View Transition) 중에는 effect가 전환이 끝난 뒤에 실행되므로, 들어오는 화면의 첫 그림을 캐시로 그릴 때 쓴다.
     */
    peek(): T | undefined {
      return value && now() - value.at < ttlMs ? value.data : undefined;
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

/**
 * 조건별 요청 캐시(분석 결과): 키마다 유효기간(TTL) 동안 성공한 응답을 재사용하고, 진행 중인 같은 키 요청은 공유한다.
 * - 실패는 저장하지 않는다. force=true면 저장값을 무시하고 새로 받는다(같은 키 요청이 진행 중이면 그것을 공유).
 * - 공유 요청은 개별 호출의 취소와 무관하게 끝까지 진행한다(호출 쪽은 abortable()로 기다림만 취소).
 * - 오래 쓰지 않은 키부터 지워 maxEntries개까지만 보관한다.
 */
export function keyedRequest<A, T>(
  fetcher: (args: A) => Promise<T>,
  keyOf: (args: A) => string,
  ttlMs: number,
  maxEntries = 50,
  now: () => number = Date.now,
) {
  const values = new Map<string, { data: T; at: number }>();
  const inflight = new Map<string, Promise<T>>();
  return {
    get(args: A, force = false): Promise<T> {
      const key = keyOf(args);
      const hit = values.get(key);
      if (!force && hit && now() - hit.at < ttlMs) {
        values.delete(key); // 최근에 쓴 키를 뒤로(오래 안 쓴 키부터 지운다)
        values.set(key, hit);
        return Promise.resolve(hit.data);
      }
      const running = inflight.get(key);
      if (running) return running;
      const request = fetcher(args).then((data) => {
        values.delete(key);
        values.set(key, { data, at: now() });
        while (values.size > maxEntries) values.delete(values.keys().next().value as string);
        return data;
      });
      inflight.set(key, request);
      const clear = () => {
        if (inflight.get(key) === request) inflight.delete(key);
      };
      request.then(clear, clear);
      return request;
    },
    /** 유효기간 안의 저장값을 요청 없이 바로 돌려준다(없으면 undefined). 최근 사용 순서는 바꾸지 않는다. */
    peek(args: A): T | undefined {
      const hit = values.get(keyOf(args));
      return hit && now() - hit.at < ttlMs ? hit.data : undefined;
    },
    /** 저장된 값을 모두 버린다(진행 중 요청은 그대로). */
    clear() {
      values.clear();
    },
  };
}
