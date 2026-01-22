/**
 * Test Tagging System
 * Provides decorators and utilities for tagging tests
 *
 * Usage:
 * - In test title: test('should login @smoke @critical', ...)
 * - Run specific tags: npx playwright test --grep @smoke
 * - Run multiple tags: npx playwright test --grep "@smoke|@critical"
 * - Exclude tags: npx playwright test --grep-invert @slow
 */
import { test as base } from '@playwright/test';

/**
 * Predefined test tags
 */
export const TAGS = {
  // Priority tags
  SMOKE: '@smoke',
  CRITICAL: '@critical',
  REGRESSION: '@regression',

  // Test type tags
  UI: '@ui',
  API: '@api',
  E2E: '@e2e',
  UNIT: '@unit',
  INTEGRATION: '@integration',

  // Feature tags
  AUTH: '@auth',
  PAYMENT: '@payment',
  BILLING: '@billing',
  TEAM: '@team',
  DASHBOARD: '@dashboard',
  SETTINGS: '@settings',
  ADMIN: '@admin',

  // Status tags
  WIP: '@wip',
  FLAKY: '@flaky',
  SLOW: '@slow',
  SKIP_CI: '@skip-ci',

  // Environment tags
  DEV_ONLY: '@dev-only',
  STAGING_ONLY: '@staging-only',
  PROD_SAFE: '@prod-safe',

  // Browser tags
  CHROME_ONLY: '@chrome-only',
  FIREFOX_ONLY: '@firefox-only',
  WEBKIT_ONLY: '@webkit-only',

  // Other tags
  SECURITY: '@security',
  PERFORMANCE: '@performance',
  ACCESSIBILITY: '@a11y',
  MOBILE: '@mobile',
  RESPONSIVE: '@responsive',
} as const;

/**
 * Tag type
 */
export type Tag = typeof TAGS[keyof typeof TAGS];

/**
 * Create tagged test title
 */
export function tagged(title: string, ...tags: Tag[]): string {
  const tagString = tags.join(' ');
  return `${title} ${tagString}`.trim();
}

/**
 * Create smoke test title
 */
export function smoke(title: string): string {
  return tagged(title, TAGS.SMOKE);
}

/**
 * Create critical test title
 */
export function critical(title: string): string {
  return tagged(title, TAGS.CRITICAL);
}

/**
 * Create regression test title
 */
export function regression(title: string): string {
  return tagged(title, TAGS.REGRESSION);
}

/**
 * Create flaky test title (for known flaky tests)
 */
export function flaky(title: string): string {
  return tagged(title, TAGS.FLAKY);
}

/**
 * Create slow test title
 */
export function slow(title: string): string {
  return tagged(title, TAGS.SLOW);
}

/**
 * Extended test with tag support
 */
export const test = base.extend<{
  tags: Tag[];
}>({
  tags: [[], { option: true }],
});

/**
 * Skip test in CI
 */
export function skipInCI(testFn: typeof test): typeof test {
  if (process.env.CI) {
    return testFn.skip;
  }
  return testFn;
}

/**
 * Skip test based on environment
 */
export function skipInEnv(testFn: typeof test, env: string): typeof test {
  if (process.env.TEST_ENV === env) {
    return testFn.skip;
  }
  return testFn;
}

/**
 * Only run in specific environment
 */
export function onlyInEnv(testFn: typeof test, env: string): typeof test {
  if (process.env.TEST_ENV !== env) {
    return testFn.skip;
  }
  return testFn;
}

/**
 * Tag helper for describe blocks
 */
export function taggedDescribe(title: string, ...tags: Tag[]): string {
  return tagged(title, ...tags);
}

/**
 * Get tags from test title
 */
export function extractTags(title: string): Tag[] {
  const tagPattern = /@[\w-]+/g;
  const matches = title.match(tagPattern) || [];
  return matches as Tag[];
}

/**
 * Check if title has specific tag
 */
export function hasTag(title: string, tag: Tag): boolean {
  return title.includes(tag);
}

/**
 * Remove tags from title
 */
export function removeTagsFromTitle(title: string): string {
  return title.replace(/@[\w-]+/g, '').trim();
}

/**
 * Create test suite with common tags
 */
export function createTaggedSuite(
  suiteName: string,
  tags: Tag[],
  tests: Array<{ name: string; fn: () => Promise<void> }>
) {
  const suiteTitle = tagged(suiteName, ...tags);

  test.describe(suiteTitle, () => {
    for (const { name, fn } of tests) {
      test(name, fn);
    }
  });
}

/**
 * Example usage:
 *
 * import { test, TAGS, tagged, smoke, critical } from '../utils/tags';
 *
 * test.describe('Login Tests', () => {
 *   test(smoke('should login with valid credentials'), async ({ page }) => {
 *     // test code
 *   });
 *
 *   test(critical('should show error for invalid credentials'), async ({ page }) => {
 *     // test code
 *   });
 *
 *   test(tagged('should remember user', TAGS.REGRESSION, TAGS.AUTH), async ({ page }) => {
 *     // test code
 *   });
 * });
 *
 * // Run examples:
 * // npx playwright test --grep @smoke
 * // npx playwright test --grep "@smoke|@critical"
 * // npx playwright test --grep-invert @slow
 * // npx playwright test --grep "@payment.*@regression"
 */
