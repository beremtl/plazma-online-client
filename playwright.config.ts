import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

function detectLocalChromium(): string | undefined {
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) {
    return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  }

  // Fallback to locally cached Playwright Chromium if version-specific download isn't present
  const fallbackCandidates = [
    join(homedir(), '.cache', 'ms-playwright', 'chromium-1243', 'chrome-linux64', 'chrome'),
    join(homedir(), '.cache', 'ms-playwright', 'chromium-1243', 'chrome-linux', 'chrome'),
  ];

  return fallbackCandidates.find((candidate) => existsSync(candidate));
}

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: process.env.CI ? 1 : 2,
  timeout: 45_000,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4174',
    trace: 'on-first-retry',
    locale: 'ru-RU',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: process.env.CI
          ? undefined
          : {
              executablePath: detectLocalChromium(),
            },
      },
    },
  ],
  webServer: {
    command: 'npm run preview -- --port 4174 --host 127.0.0.1',
    url: 'http://127.0.0.1:4174',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
