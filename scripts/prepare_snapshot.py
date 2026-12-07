"""Build (or check) the local, Git-ignored development snapshot from existing AI data. No external data download.

  ../HUFS-Histock-AI/.venv/bin/python scripts/prepare_snapshot.py          # 갱신(public/snapshot.json)
  ../HUFS-Histock-AI/.venv/bin/python scripts/prepare_snapshot.py --check  # 실행 중인 AI의 최신 기준일과 같은지만 확인

- 데이터 출처: 실행 중인 AI가 쓰는 AI 저장소(또는 worktree)의 data/raw/price_SPY.parquet(yfinance 수정주가, AI 수집본)와
  실행 중인 백엔드의 분석 응답. 외부 시세 업체(Tiingo 등) 값은 읽지도 저장하지도 않는다.
- AI 위치: HISTOCK_AI_DIR(기본 ../HUFS-Histock-AI). 백엔드 scripts/local-stack.sh가 띄운 AI와 같은 폴더를 써야 한다
  (`zsh ../HUFS-Histock-backend/scripts/local-stack.sh snapshot`이 맞춰서 부른다).
- 백엔드 주소: HISTOCK_API_BASE(기본 http://127.0.0.1:8080).
- 저장본은 개발 서버 전용이다: .gitignore와 vite.config.ts가 Git·운영 빌드에서 뺀다.
- 기준일이 AI health.date_end와 다르면 개발 서버의 app.spec 일부가 사전 조건에서 멈춘다(e2e/app.spec.ts currentSnapshot).
"""
import json
import os
import sys
from pathlib import Path
from urllib.request import urlopen

root = Path(__file__).resolve().parents[1]
api = os.environ.get('HISTOCK_API_BASE', 'http://127.0.0.1:8080').rstrip('/')
ai_dir = Path(os.environ.get('HISTOCK_AI_DIR', root.parent / 'HUFS-Histock-AI')).resolve()
target = root / 'public/snapshot.json'


def get(path, timeout=10):
    with urlopen(f'{api}{path}', timeout=timeout) as response:
        return json.load(response)


def fail(message):
    print(f'!! {message}', file=sys.stderr)
    sys.exit(1)


try:
    health = get('/api/v1/analysis/health')
except OSError as error:
    fail(f'백엔드({api})에 연결하지 못했습니다: {error}. 로컬 서버를 먼저 실행하세요(local-stack.sh start).')
date = health['date_end']

if '--check' in sys.argv[1:]:
    if not target.exists():
        fail(f'저장본이 없습니다({target}). AI 최신 기준일 {date}에 맞춰 만들려면 local-stack.sh snapshot.')
    current = json.loads(target.read_text(encoding='utf-8'))
    have = current.get('dataDate')
    if have != date:
        fail(f'저장본 기준일 {have} ≠ AI health.date_end {date}. 갱신: local-stack.sh snapshot (또는 HISTOCK_AI_DIR·HISTOCK_API_BASE를 맞춰 npm run snapshot)')
    print(f'저장본 기준일 {have} = AI health.date_end {date} (일치)')
    sys.exit(0)

import pandas as pd  # noqa: E402  (확인 모드는 pandas 없이 동작)

source = ai_dir / 'data/raw/price_SPY.parquet'
if not source.exists():
    fail(f'AI 가격 파일이 없습니다: {source} (HISTOCK_AI_DIR 확인)')
data = pd.read_parquet(source)
last = str(data.index.max().date())
if last < date:
    fail(f'{source}의 마지막 날짜 {last}가 AI health.date_end {date}보다 이릅니다. 실행 중인 AI와 다른 폴더입니다(HISTOCK_AI_DIR).')
analysis = get(f'/api/v1/analysis/search?date={date}&method=hybrid&cases=5&explain=true', timeout=70)
if analysis['query']['date'] != date:
    fail(f'분석 기준일 {analysis["query"]["date"]} ≠ health.date_end {date}')

main = data.loc[:date].tail(240)
if len(main) != 240 or str(main.index[-1].date()) != date:
    fail(f'현재 기준일 {date}로 끝나는 240거래일을 만들지 못했습니다.')
windows = [main]
for case in analysis['cases']:
    window = data.loc[:case['date']].tail(20)
    if len(window) != 20 or str(window.index[-1].date()) != case['date']:
        fail(f'사례 {case["date"]}의 입력 20거래일을 만들지 못했습니다.')
    windows.append(window)
    # 사례 기준일 이후 20거래일(D+1~D+20): 질의일까지 관측이 끝난 과거 결과(차트의 이후 구간 표시용).
    after = data.loc[case['date']:date].iloc[1:21]
    path_after = (case.get('explain') or {}).get('path_after')
    if path_after is not None and [str(d.date()) for d in after.index[:path_after['observed']]] != path_after['dates']:
        fail(f'사례 {case["date"]}의 이후 거래일이 AI path_after와 다릅니다(가격 파일과 AI가 다른 데이터).')
    windows.append(after)
prices = pd.concat(windows)
prices = prices[~prices.index.duplicated()].sort_index().reset_index()
prices['date'] = prices['date'].dt.strftime('%Y-%m-%d')
payload = {'analysis': analysis, 'prices': prices.to_dict(orient='records'), 'dataDate': date,
           'source': '로컬 AI 데이터 · yfinance · 배당·분할 보정 OHLCV · 실시간 아님'}
target.parent.mkdir(exist_ok=True)
# 같은 디스크의 Git 제외 폴더에 먼저 쓰고 바꾼다(중간 실패 파일이 public/에 남아 빌드에 섞이지 않게).
temporary = root / 'node_modules/.histock-snapshot.json.tmp'
temporary.write_text(json.dumps(payload, ensure_ascii=False, allow_nan=False), encoding='utf-8')
temporary.replace(target)
print(f'저장본 생성: {date}, {len(prices)}개 일봉 (AI 데이터 {source}) → {target}')
