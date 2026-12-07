import { defineConfig } from "@playwright/test";

// HISTOCK_E2E_PORT: 기본 5173(공식 로컬 실행). 공식 실행 환경을 그대로 둔 채 별도 포트(예: 5191)의 개발 서버로 검증할 때 준다.
// 그 포트에 이미 떠 있는 개발 서버(HISTOCK_API_TARGET으로 별도 백엔드에 연결)를 재사용한다.
const port = Number(process.env.HISTOCK_E2E_PORT ?? 5173);
// 화면 파일(실패 캡처·trace·영상)은 기본으로 남기지 않는다(Phase 15, e2e/support/artifacts.ts와 같은 규칙).
// 시세 없는 백엔드로 디버깅할 때만 HISTOCK_E2E_ARTIFACTS=1. HISTOCK_REAL_PRICES·HISTOCK_E2E_NO_ARTIFACTS가 있으면 항상 끈다
// (실제 시세 값이 담긴 화면을 파일로 저장하지 않기 위해. 실패 원인은 오류 메시지와 error-context 텍스트로 본다).
const artifacts = !!process.env.HISTOCK_E2E_ARTIFACTS && !process.env.HISTOCK_REAL_PRICES && !process.env.HISTOCK_E2E_NO_ARTIFACTS;

export default defineConfig({
  testDir: "./e2e",
  timeout: 90000,
  workers: 1,
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    channel: "chrome",
    viewport: { width: 1600, height: 1050 },
    screenshot: artifacts ? "only-on-failure" : "off",
    trace: artifacts ? "retain-on-failure" : "off",
    video: "off",
  },
  webServer: {
    command: port === 5173 ? "npm run dev" : `npx vite --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !process.env.CI,
  },
});
