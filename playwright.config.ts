import { defineConfig } from '@playwright/test'
const baseURL = process.env.DRESS_TEST_URL || 'http://127.0.0.1:4273'
export default defineConfig({
  testDir: './tests/ui',
  workers: 1,
  retries: 0,
  reporter: 'list',
  timeout: 65000,
  expect: { timeout: 10000 },
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'en-US',
    timezoneId: 'Asia/Baku',
  },
  projects: [
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } } },
    {
      name: 'phone',
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      },
    },
    { name: 'firefox', use: { browserName: 'firefox', viewport: { width: 1280, height: 800 } } },
    {
      name: 'safari',
      use: {
        browserName: 'webkit',
        launchOptions: { executablePath: process.env.DRESS_WEBKIT },
        viewport: { width: 375, height: 812 },
        hasTouch: true,
        isMobile: true,
      },
    },
  ],
  webServer: process.env.DRESS_TEST_URL
    ? undefined
    : {
        command: 'npm run start',
        env: { DATABASE_URL: ':memory:', PORT: '4273', DRESSCODE_HOST: '127.0.0.1' },
        url: baseURL,
        reuseExistingServer: false,
        timeout: 90000,
      },
})
