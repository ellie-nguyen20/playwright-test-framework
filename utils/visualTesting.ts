/**
 * Visual Regression Testing Utilities
 * Provides screenshot comparison and visual testing helpers
 */
import { Page, Locator, expect } from '@playwright/test';
import { existsSync, mkdirSync } from 'fs';
import { join } from 'path';

/**
 * Visual test configuration
 */
export interface VisualTestConfig {
  threshold?: number; // 0-1, percentage of pixels that can differ
  maxDiffPixels?: number; // Maximum number of different pixels
  maxDiffPixelRatio?: number; // Maximum ratio of different pixels
  animations?: 'disabled' | 'allow';
  mask?: Locator[]; // Elements to mask during comparison
  stylePath?: string; // Path to CSS to inject before screenshot
}

/**
 * Default visual test configuration
 */
const defaultVisualConfig: VisualTestConfig = {
  threshold: 0.2,
  animations: 'disabled',
};

/**
 * Screenshot directories
 */
const SCREENSHOT_DIRS = {
  baseline: 'visual-baselines',
  actual: 'visual-actual',
  diff: 'visual-diff',
};

/**
 * Ensure screenshot directories exist
 */
function ensureDirectories(): void {
  const baseDir = join(process.cwd(), 'test-results');
  for (const dir of Object.values(SCREENSHOT_DIRS)) {
    const fullPath = join(baseDir, dir);
    if (!existsSync(fullPath)) {
      mkdirSync(fullPath, { recursive: true });
    }
  }
}

/**
 * Disable animations on page
 */
async function disableAnimations(page: Page): Promise<void> {
  await page.addStyleTag({
    content: `
      *, *::before, *::after {
        animation-duration: 0s !important;
        animation-delay: 0s !important;
        transition-duration: 0s !important;
        transition-delay: 0s !important;
        caret-color: transparent !important;
      }
    `,
  });
}

/**
 * Hide dynamic elements
 */
async function hideDynamicElements(page: Page, selectors: string[]): Promise<void> {
  for (const selector of selectors) {
    await page.addStyleTag({
      content: `${selector} { visibility: hidden !important; }`,
    });
  }
}

/**
 * Take full page screenshot with configuration
 */
export async function takeFullPageScreenshot(
  page: Page,
  name: string,
  config: VisualTestConfig = {}
): Promise<Buffer> {
  const options = { ...defaultVisualConfig, ...config };

  if (options.animations === 'disabled') {
    await disableAnimations(page);
  }

  // Wait for network idle and animations to complete
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500); // Extra wait for CSS transitions

  return await page.screenshot({
    fullPage: true,
    animations: options.animations,
    mask: options.mask,
  });
}

/**
 * Take element screenshot
 */
export async function takeElementScreenshot(
  locator: Locator,
  name: string,
  config: VisualTestConfig = {}
): Promise<Buffer> {
  const options = { ...defaultVisualConfig, ...config };
  const page = locator.page();

  if (options.animations === 'disabled') {
    await disableAnimations(page);
  }

  await locator.waitFor({ state: 'visible' });
  await page.waitForTimeout(300); // Wait for any animations

  return await locator.screenshot({
    animations: options.animations,
    mask: options.mask,
  });
}

/**
 * Compare page screenshot with baseline
 */
export async function comparePageScreenshot(
  page: Page,
  name: string,
  config: VisualTestConfig = {}
): Promise<void> {
  const options = { ...defaultVisualConfig, ...config };

  if (options.animations === 'disabled') {
    await disableAnimations(page);
  }

  await page.waitForLoadState('networkidle');

  await expect(page).toHaveScreenshot(`${name}.png`, {
    threshold: options.threshold,
    maxDiffPixels: options.maxDiffPixels,
    maxDiffPixelRatio: options.maxDiffPixelRatio,
    animations: options.animations,
    mask: options.mask,
  });
}

/**
 * Compare element screenshot with baseline
 */
export async function compareElementScreenshot(
  locator: Locator,
  name: string,
  config: VisualTestConfig = {}
): Promise<void> {
  const options = { ...defaultVisualConfig, ...config };
  const page = locator.page();

  if (options.animations === 'disabled') {
    await disableAnimations(page);
  }

  await locator.waitFor({ state: 'visible' });

  await expect(locator).toHaveScreenshot(`${name}.png`, {
    threshold: options.threshold,
    maxDiffPixels: options.maxDiffPixels,
    maxDiffPixelRatio: options.maxDiffPixelRatio,
    animations: options.animations,
    mask: options.mask,
  });
}

/**
 * Visual test helper class
 */
export class VisualTester {
  private page: Page;
  private config: VisualTestConfig;
  private dynamicSelectors: string[] = [];

  constructor(page: Page, config: VisualTestConfig = {}) {
    this.page = page;
    this.config = { ...defaultVisualConfig, ...config };
    ensureDirectories();
  }

  /**
   * Add selectors to hide during screenshots
   */
  hideDynamic(...selectors: string[]): this {
    this.dynamicSelectors.push(...selectors);
    return this;
  }

  /**
   * Prepare page for screenshot
   */
  async prepare(): Promise<void> {
    if (this.config.animations === 'disabled') {
      await disableAnimations(this.page);
    }

    if (this.dynamicSelectors.length > 0) {
      await hideDynamicElements(this.page, this.dynamicSelectors);
    }

    await this.page.waitForLoadState('networkidle');
    await this.page.waitForTimeout(500);
  }

  /**
   * Compare full page
   */
  async comparePage(name: string): Promise<void> {
    await this.prepare();
    await expect(this.page).toHaveScreenshot(`${name}.png`, {
      threshold: this.config.threshold,
      maxDiffPixels: this.config.maxDiffPixels,
      maxDiffPixelRatio: this.config.maxDiffPixelRatio,
      animations: this.config.animations,
      fullPage: true,
    });
  }

  /**
   * Compare element
   */
  async compareElement(locator: Locator, name: string): Promise<void> {
    await this.prepare();
    await locator.waitFor({ state: 'visible' });
    await expect(locator).toHaveScreenshot(`${name}.png`, {
      threshold: this.config.threshold,
      maxDiffPixels: this.config.maxDiffPixels,
      maxDiffPixelRatio: this.config.maxDiffPixelRatio,
      animations: this.config.animations,
    });
  }

  /**
   * Compare above the fold (viewport only)
   */
  async compareViewport(name: string): Promise<void> {
    await this.prepare();
    await expect(this.page).toHaveScreenshot(`${name}.png`, {
      threshold: this.config.threshold,
      maxDiffPixels: this.config.maxDiffPixels,
      maxDiffPixelRatio: this.config.maxDiffPixelRatio,
      animations: this.config.animations,
      fullPage: false,
    });
  }

  /**
   * Compare multiple viewports (responsive)
   */
  async compareResponsive(
    name: string,
    viewports: Array<{ width: number; height: number; name: string }>
  ): Promise<void> {
    const originalSize = this.page.viewportSize();

    for (const viewport of viewports) {
      await this.page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      await this.prepare();
      await expect(this.page).toHaveScreenshot(`${name}-${viewport.name}.png`, {
        threshold: this.config.threshold,
        animations: this.config.animations,
        fullPage: true,
      });
    }

    // Restore original viewport
    if (originalSize) {
      await this.page.setViewportSize(originalSize);
    }
  }
}

/**
 * Create visual tester for page
 */
export function createVisualTester(
  page: Page,
  config?: VisualTestConfig
): VisualTester {
  return new VisualTester(page, config);
}

/**
 * Common dynamic elements to hide
 */
export const COMMON_DYNAMIC_SELECTORS = [
  '[data-testid="timestamp"]',
  '[data-testid="date"]',
  '.timestamp',
  '.date-time',
  '.loading',
  '.spinner',
  '[data-loading]',
  'iframe',
  'video',
  '.advertisement',
  '.ads',
];

/**
 * Responsive viewport presets
 */
export const RESPONSIVE_VIEWPORTS = [
  { width: 375, height: 667, name: 'mobile' },
  { width: 768, height: 1024, name: 'tablet' },
  { width: 1280, height: 720, name: 'desktop' },
  { width: 1920, height: 1080, name: 'large-desktop' },
];

/**
 * Example usage:
 *
 * import { createVisualTester, COMMON_DYNAMIC_SELECTORS, RESPONSIVE_VIEWPORTS } from '../utils/visualTesting';
 *
 * test('visual regression - dashboard', async ({ page }) => {
 *   const visualTester = createVisualTester(page)
 *     .hideDynamic(...COMMON_DYNAMIC_SELECTORS);
 *
 *   await page.goto('/dashboard');
 *   await visualTester.comparePage('dashboard');
 * });
 *
 * test('responsive visual - homepage', async ({ page }) => {
 *   const visualTester = createVisualTester(page);
 *   await page.goto('/');
 *   await visualTester.compareResponsive('homepage', RESPONSIVE_VIEWPORTS);
 * });
 */
