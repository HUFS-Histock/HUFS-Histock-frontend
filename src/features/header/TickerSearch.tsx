import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { STATUS_TEXT, displayInput, instrument, matchTickers, searchExample } from "../../lib/tickers";
import type { TickerInfo, TickerList } from "../../lib/tickers";

export type TickerSearchProps = {
  /** 지금 보고 있는 종목. */
  ticker: string;
  list: TickerList | null;
  status: "loading" | "ok" | "error";
  onSelect: (ticker: string) => void;
  onRetry: () => void;
};

/** 분석할 수 있는 상태의 종목만 고를 수 있다(일시 중단 종목은 상태만 보여 준다). */
function selectable(info: TickerInfo): boolean {
  return info.status !== "unavailable";
}

/**
 * 머리글 종목 검색(WAI-ARIA combobox + listbox). 기존 검색 표시줄 모양을 그대로 쓴다.
 * - 검색어: 티커, 공식 이름, 서버가 확인한 한국어·영어 별칭(공백·하이픈·대소문자 무시). 빈 검색어는 지원 종목 전체.
 * - 결과: 티커·종목명·거래소·지원 상태. 지원 목록 밖 검색어는 '지원하지 않음'으로만 안내하고 고를 수 없다.
 * - 키보드: ↑↓ 이동, Enter 선택, Escape 닫기(닫혀 있으면 검색어 지우기), Tab 닫기. 바깥 클릭·터치로 닫는다.
 */
export function TickerSearch({ ticker, list, status, onSelect, onRetry }: TickerSearchProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [focused, setFocused] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const listId = `${id}-list`;

  const matches = list ? matchTickers(list.tickers, query) : [];
  const current = instrument(ticker, list?.tickers.find((t) => t.ticker === ticker));
  const activeIndex = matches.length ? Math.min(active, matches.length - 1) : -1;

  // 바깥을 누르면(마우스·터치·펜) 닫는다.
  useEffect(() => {
    if (!open) return;
    const handle = (event: PointerEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", handle);
    return () => document.removeEventListener("pointerdown", handle);
  }, [open]);

  function close(clear = false) {
    setOpen(false);
    if (clear) setQuery("");
  }

  function choose(info: TickerInfo) {
    if (!selectable(info)) return;
    close(true);
    input.current?.blur();
    onSelect(info.ticker);
  }

  function step(delta: number) {
    if (!matches.length) return;
    let next = activeIndex;
    for (let k = 0; k < matches.length; k++) {
      next = (next + delta + matches.length) % matches.length;
      if (selectable(matches[next].info)) break;
    }
    setActive(next);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      step(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (open && activeIndex >= 0) choose(matches[activeIndex].info);
      else setOpen(true);
    } else if (event.key === "Escape") {
      // 차트의 Escape(비교 선택 해제)로 전달하지 않는다.
      event.stopPropagation();
      if (open) close();
      else setQuery("");
    } else if (event.key === "Tab") {
      close();
    }
  }

  const shown = displayInput(query);
  return (
    <div
      ref={box}
      className="instrument-search"
      data-testid="ticker-search"
      onBlur={(event) => {
        if (!box.current?.contains(event.relatedTarget as Node | null)) {
          setFocused(false);
          close();
        }
      }}
    >
      <span aria-hidden="true">⌕</span>
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-label="종목 검색"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && activeIndex >= 0 ? `${id}-opt-${matches[activeIndex].info.ticker}` : undefined}
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="go"
        maxLength={40}
        value={query}
        placeholder={focused ? `티커·종목명 검색 (예: ${searchExample(list)})` : `${current.ticker} · ${current.shortName}`}
        onFocus={() => {
          setFocused(true);
          setOpen(true);
        }}
        onClick={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
      />
      {open && (
        // 목록을 누르는 동안 입력란 포커스를 유지한다(선택은 click에서).
        <div className="ticker-popup" onPointerDown={(event) => event.preventDefault()}>
          <ul id={listId} role="listbox" aria-label="지원 종목">
            {matches.map(({ info }, i) => {
              const ok = selectable(info);
              return (
                <li
                  key={info.ticker}
                  id={`${id}-opt-${info.ticker}`}
                  role="option"
                  aria-selected={i === activeIndex}
                  aria-disabled={!ok || undefined}
                  data-ticker={info.ticker}
                  className={`ticker-option${i === activeIndex ? " active" : ""}${ok ? "" : " disabled"}`}
                  onPointerEnter={() => ok && setActive(i)}
                  onClick={() => choose(info)}
                >
                  <b>{info.ticker}</b>
                  <span className="ticker-option-name">
                    {info.name}
                    {info.name_ko && <small> · {info.name_ko}</small>}
                  </span>
                  <span className="ticker-option-meta">
                    {info.exchange ?? "—"} ·{" "}
                    <span className={`ticker-status ${info.status}`}>{STATUS_TEXT[info.status]}</span>
                    {info.ticker === ticker && <span className="ticker-current"> · 현재</span>}
                  </span>
                </li>
              );
            })}
          </ul>
          {status === "loading" && !list && (
            <p className="ticker-popup-note" role="status">
              지원 종목을 불러오는 중이에요.
            </p>
          )}
          {status === "error" && !list && (
            <p className="ticker-popup-note" role="alert">
              지원 종목 목록을 불러오지 못했어요.{" "}
              <button type="button" className="text-button" onClick={onRetry}>
                다시 시도
              </button>
            </p>
          )}
          {list && matches.length === 0 && (
            <p className="ticker-popup-note" role="status" data-testid="ticker-no-match">
              {shown ? `'${shown}'과(와) 일치하는 지원 종목이 없어요. ` : ""}현재 지원 종목은{" "}
              {list.tickers.map((t) => t.ticker).join(", ")}이에요.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
