/**
 * Custom assertion utilities for testing
 */
import { Page, Locator, expect } from '@playwright/test';

/**
 * Assert element is visible with custom error message
 */
export async function assertVisible(
  locator: Locator,
  message?: string
): Promise<void> {
  await expect(locator, message).toBeVisible();
}

/**
 * Assert element is hidden
 */
export async function assertHidden(
  locator: Locator,
  message?: string
): Promise<void> {
  await expect(locator, message).toBeHidden();
}

/**
 * Assert element contains text
 */
export async function assertContainsText(
  locator: Locator,
  text: string | RegExp,
  message?: string
): Promise<void> {
  await expect(locator, message).toContainText(text);
}

/**
 * Assert element has exact text
 */
export async function assertHasText(
  locator: Locator,
  text: string | RegExp,
  message?: string
): Promise<void> {
  await expect(locator, message).toHaveText(text);
}

/**
 * Assert page URL matches
 */
export async function assertUrl(
  page: Page,
  url: string | RegExp,
  message?: string
): Promise<void> {
  await expect(page, message).toHaveURL(url);
}

/**
 * Assert page title matches
 */
export async function assertTitle(
  page: Page,
  title: string | RegExp,
  message?: string
): Promise<void> {
  await expect(page, message).toHaveTitle(title);
}

/**
 * Assert element has specific attribute
 */
export async function assertHasAttribute(
  locator: Locator,
  name: string,
  value: string | RegExp,
  message?: string
): Promise<void> {
  await expect(locator, message).toHaveAttribute(name, value);
}

/**
 * Assert element has specific class
 */
export async function assertHasClass(
  locator: Locator,
  className: string | RegExp,
  message?: string
): Promise<void> {
  await expect(locator, message).toHaveClass(className);
}

/**
 * Assert element is enabled
 */
export async function assertEnabled(
  locator: Locator,
  message?: string
): Promise<void> {
  await expect(locator, message).toBeEnabled();
}

/**
 * Assert element is disabled
 */
export async function assertDisabled(
  locator: Locator,
  message?: string
): Promise<void> {
  await expect(locator, message).toBeDisabled();
}

/**
 * Assert element is checked (checkbox/radio)
 */
export async function assertChecked(
  locator: Locator,
  message?: string
): Promise<void> {
  await expect(locator, message).toBeChecked();
}

/**
 * Assert element is not checked
 */
export async function assertNotChecked(
  locator: Locator,
  message?: string
): Promise<void> {
  await expect(locator, message).not.toBeChecked();
}

/**
 * Assert input has specific value
 */
export async function assertValue(
  locator: Locator,
  value: string | RegExp,
  message?: string
): Promise<void> {
  await expect(locator, message).toHaveValue(value);
}

/**
 * Assert element count
 */
export async function assertCount(
  locator: Locator,
  count: number,
  message?: string
): Promise<void> {
  await expect(locator, message).toHaveCount(count);
}

/**
 * Assert element is focused
 */
export async function assertFocused(
  locator: Locator,
  message?: string
): Promise<void> {
  await expect(locator, message).toBeFocused();
}

/**
 * Assert element has CSS property
 */
export async function assertHasCss(
  locator: Locator,
  name: string,
  value: string | RegExp,
  message?: string
): Promise<void> {
  await expect(locator, message).toHaveCSS(name, value);
}

/**
 * Assert no console errors on page
 */
export async function assertNoConsoleErrors(
  errors: Array<{ type: string; text: string }>
): Promise<void> {
  const consoleErrors = errors.filter((e) => e.type === 'error');
  expect(consoleErrors, 'Expected no console errors').toHaveLength(0);
}

/**
 * Assert no failed network requests
 */
export async function assertNoFailedRequests(
  failedRequests: Array<{ url: string; status: number }>
): Promise<void> {
  expect(failedRequests, 'Expected no failed network requests').toHaveLength(0);
}

/**
 * Assert API response status
 */
export async function assertApiStatus(
  response: { status: () => number },
  expectedStatus: number,
  message?: string
): Promise<void> {
  expect(
    response.status(),
    message || `Expected status ${expectedStatus}, got ${response.status()}`
  ).toBe(expectedStatus);
}

/**
 * Assert API response contains data
 */
export async function assertApiResponseContains(
  response: { json: () => Promise<any> },
  expectedData: Record<string, any>
): Promise<void> {
  const body = await response.json();
  for (const [key, value] of Object.entries(expectedData)) {
    expect(body[key], `Expected ${key} to be ${value}`).toBe(value);
  }
}

/**
 * Assert element is in viewport
 */
export async function assertInViewport(
  locator: Locator,
  message?: string
): Promise<void> {
  await expect(locator, message).toBeInViewport();
}

/**
 * Assert toast/notification message appears
 */
export async function assertToastMessage(
  page: Page,
  message: string | RegExp,
  timeout: number = 10000
): Promise<void> {
  // Common toast selectors - adjust based on your app
  const toastSelectors = [
    '[role="alert"]',
    '.toast',
    '.notification',
    '.Toastify__toast',
    '[data-testid="toast"]',
  ];

  for (const selector of toastSelectors) {
    const toast = page.locator(selector).filter({ hasText: message });
    try {
      await expect(toast).toBeVisible({ timeout: timeout / toastSelectors.length });
      return;
    } catch {
      // Try next selector
    }
  }

  throw new Error(`Toast message "${message}" not found`);
}

/**
 * Assert modal is open
 */
export async function assertModalOpen(
  page: Page,
  modalSelector?: string
): Promise<void> {
  const selector = modalSelector || '[role="dialog"], .modal, [data-testid="modal"]';
  await expect(page.locator(selector).first()).toBeVisible();
}

/**
 * Assert modal is closed
 */
export async function assertModalClosed(
  page: Page,
  modalSelector?: string
): Promise<void> {
  const selector = modalSelector || '[role="dialog"], .modal, [data-testid="modal"]';
  await expect(page.locator(selector)).toBeHidden();
}

/**
 * Assert loading indicator is gone
 */
export async function assertLoadingComplete(
  page: Page,
  loadingSelector?: string,
  timeout: number = 30000
): Promise<void> {
  const selector = loadingSelector || '[data-loading], .loading, .spinner, [aria-busy="true"]';
  await expect(page.locator(selector)).toBeHidden({ timeout });
}

/**
 * Assert form validation error
 */
export async function assertValidationError(
  locator: Locator,
  errorMessage: string | RegExp
): Promise<void> {
  // Check for error state on input
  const hasAriaInvalid = await locator.getAttribute('aria-invalid');
  expect(hasAriaInvalid, 'Expected input to have aria-invalid="true"').toBe('true');

  // Find associated error message
  const errorId = await locator.getAttribute('aria-describedby');
  if (errorId) {
    const errorElement = locator.page().locator(`#${errorId}`);
    await expect(errorElement).toContainText(errorMessage);
  }
}

/**
 * Assert table has rows
 */
export async function assertTableHasRows(
  table: Locator,
  minRows: number = 1
): Promise<void> {
  const rows = table.locator('tbody tr');
  const count = await rows.count();
  expect(count, `Expected table to have at least ${minRows} rows`).toBeGreaterThanOrEqual(minRows);
}

/**
 * Assert table contains text in column
 */
export async function assertTableContains(
  table: Locator,
  columnIndex: number,
  text: string | RegExp
): Promise<void> {
  const cells = table.locator(`tbody tr td:nth-child(${columnIndex + 1})`);
  await expect(cells.filter({ hasText: text }).first()).toBeVisible();
}

/**
 * Soft assertion - continues test on failure
 */
export function softAssert(
  condition: boolean,
  message: string,
  errors: string[]
): void {
  if (!condition) {
    errors.push(message);
  }
}

/**
 * Assert all soft assertions passed
 */
export function assertAllSoftAssertions(errors: string[]): void {
  expect(errors, `Soft assertion failures:\n${errors.join('\n')}`).toHaveLength(0);
}
