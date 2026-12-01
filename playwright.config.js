import { defineConfig } from "@playwright/test";
const port = Number(process.env.CIVILAB_TEST_PORT || 4273);
export default defineConfig({
  testDir: "./test/browser",
  timeout: 45000,
  fullyParallel: true,
  workers: 2,
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:" + port,
    headless: true,
    viewport: { width: 1366, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node scripts/serve.js",
    url: "http://127.0.0.1:" + port,
    env: { PORT: String(port), SERVE_DIST: "1" },
    reuseExistingServer: false,
  },
});
