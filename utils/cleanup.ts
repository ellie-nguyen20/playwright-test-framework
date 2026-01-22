/**
 * Test Cleanup Utilities
 * Provides standardized cleanup mechanisms for tests
 */
import { Page, APIRequestContext } from '@playwright/test';
import { logger } from './logger';

/**
 * Cleanup action interface
 */
interface CleanupAction {
  name: string;
  action: () => Promise<void>;
  priority: number; // Lower number = higher priority (runs first)
}

/**
 * Cleanup manager for managing test cleanup actions
 */
export class CleanupManager {
  private actions: CleanupAction[] = [];
  private executed: boolean = false;

  /**
   * Register a cleanup action
   */
  register(name: string, action: () => Promise<void>, priority: number = 10): void {
    if (this.executed) {
      logger.warn(`Cleanup already executed, cannot register: ${name}`);
      return;
    }
    this.actions.push({ name, action, priority });
    logger.debug(`Registered cleanup action: ${name}`);
  }

  /**
   * Execute all cleanup actions
   */
  async execute(): Promise<void> {
    if (this.executed) {
      logger.warn('Cleanup already executed');
      return;
    }

    // Sort by priority (lower = first)
    this.actions.sort((a, b) => a.priority - b.priority);

    logger.info(`Executing ${this.actions.length} cleanup actions`);

    for (const { name, action } of this.actions) {
      try {
        logger.debug(`Running cleanup: ${name}`);
        await action();
        logger.debug(`Cleanup completed: ${name}`);
      } catch (error) {
        logger.error(`Cleanup failed: ${name}`, { error: (error as Error).message });
        // Continue with other cleanup actions
      }
    }

    this.executed = true;
    this.actions = [];
  }

  /**
   * Clear all registered actions without executing
   */
  clear(): void {
    this.actions = [];
    this.executed = false;
  }

  /**
   * Get count of registered actions
   */
  get count(): number {
    return this.actions.length;
  }
}

/**
 * Global cleanup manager instance
 */
export const globalCleanup = new CleanupManager();

/**
 * Test-scoped cleanup manager factory
 */
export function createCleanupManager(): CleanupManager {
  return new CleanupManager();
}

/**
 * API cleanup utilities
 */
export class ApiCleanup {
  private request: APIRequestContext;
  private token: string;
  private baseUrl: string;

  constructor(request: APIRequestContext, token: string, baseUrl: string) {
    this.request = request;
    this.token = token;
    this.baseUrl = baseUrl;
  }

  /**
   * Delete team by ID
   */
  async deleteTeam(teamId: string): Promise<void> {
    try {
      const response = await this.request.delete(`${this.baseUrl}/api/v1/teams/${teamId}`, {
        headers: {
          Authorization: `Bearer ${this.token}`,
        },
      });
      if (response.ok()) {
        logger.debug(`Deleted team: ${teamId}`);
      }
    } catch (error) {
      logger.error(`Failed to delete team: ${teamId}`, { error: (error as Error).message });
    }
  }

  /**
   * Delete API key by ID
   */
  async deleteApiKey(keyId: string): Promise<void> {
    try {
      const response = await this.request.delete(`${this.baseUrl}/api/v1/api-keys/${keyId}`, {
        headers: {
          Authorization: `Bearer ${this.token}`,
        },
      });
      if (response.ok()) {
        logger.debug(`Deleted API key: ${keyId}`);
      }
    } catch (error) {
      logger.error(`Failed to delete API key: ${keyId}`, { error: (error as Error).message });
    }
  }

  /**
   * Delete payment method by ID
   */
  async deletePaymentMethod(methodId: string): Promise<void> {
    try {
      const response = await this.request.delete(
        `${this.baseUrl}/api/v1/payment-methods/${methodId}`,
        {
          headers: {
            Authorization: `Bearer ${this.token}`,
          },
        }
      );
      if (response.ok()) {
        logger.debug(`Deleted payment method: ${methodId}`);
      }
    } catch (error) {
      logger.error(`Failed to delete payment method: ${methodId}`, {
        error: (error as Error).message,
      });
    }
  }

  /**
   * Cancel subscription by ID
   */
  async cancelSubscription(subscriptionId: string): Promise<void> {
    try {
      const response = await this.request.post(
        `${this.baseUrl}/api/v1/subscriptions/${subscriptionId}/cancel`,
        {
          headers: {
            Authorization: `Bearer ${this.token}`,
          },
        }
      );
      if (response.ok()) {
        logger.debug(`Cancelled subscription: ${subscriptionId}`);
      }
    } catch (error) {
      logger.error(`Failed to cancel subscription: ${subscriptionId}`, {
        error: (error as Error).message,
      });
    }
  }

  /**
   * Delete user (admin only)
   */
  async deleteUser(userId: string): Promise<void> {
    try {
      const response = await this.request.delete(`${this.baseUrl}/api/v1/admin/users/${userId}`, {
        headers: {
          Authorization: `Bearer ${this.token}`,
        },
      });
      if (response.ok()) {
        logger.debug(`Deleted user: ${userId}`);
      }
    } catch (error) {
      logger.error(`Failed to delete user: ${userId}`, { error: (error as Error).message });
    }
  }
}

/**
 * UI cleanup utilities
 */
export class UiCleanup {
  private page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Clear all storage
   */
  async clearStorage(): Promise<void> {
    try {
      await this.page.evaluate(() => {
        localStorage.clear();
        sessionStorage.clear();
      });
      logger.debug('Cleared browser storage');
    } catch (error) {
      logger.error('Failed to clear storage', { error: (error as Error).message });
    }
  }

  /**
   * Clear cookies
   */
  async clearCookies(): Promise<void> {
    try {
      await this.page.context().clearCookies();
      logger.debug('Cleared cookies');
    } catch (error) {
      logger.error('Failed to clear cookies', { error: (error as Error).message });
    }
  }

  /**
   * Close all dialogs
   */
  async closeDialogs(): Promise<void> {
    try {
      // Close any open modals
      const closeButtons = this.page.locator(
        '[data-testid="modal-close"], .modal-close, [aria-label="Close"]'
      );
      const count = await closeButtons.count();
      for (let i = 0; i < count; i++) {
        await closeButtons.nth(i).click().catch(() => {});
      }
      logger.debug('Closed dialogs');
    } catch (error) {
      logger.error('Failed to close dialogs', { error: (error as Error).message });
    }
  }

  /**
   * Logout user
   */
  async logout(): Promise<void> {
    try {
      await this.page.evaluate(() => {
        localStorage.removeItem('meganova_newlook_token');
        sessionStorage.clear();
      });
      await this.page.goto('/');
      logger.debug('Logged out user');
    } catch (error) {
      logger.error('Failed to logout', { error: (error as Error).message });
    }
  }

  /**
   * Full cleanup
   */
  async fullCleanup(): Promise<void> {
    await this.closeDialogs();
    await this.clearStorage();
    await this.clearCookies();
  }
}

/**
 * Create cleanup context for a test
 */
export function createTestCleanup(
  page: Page,
  request: APIRequestContext,
  token: string,
  baseUrl: string
): {
  cleanup: CleanupManager;
  api: ApiCleanup;
  ui: UiCleanup;
} {
  return {
    cleanup: createCleanupManager(),
    api: new ApiCleanup(request, token, baseUrl),
    ui: new UiCleanup(page),
  };
}

/**
 * Cleanup fixture for Playwright
 * Usage in fixtures:
 *
 * export const test = base.extend<{ cleanup: CleanupManager }>({
 *   cleanup: async ({}, use) => {
 *     const cleanup = createCleanupManager();
 *     await use(cleanup);
 *     await cleanup.execute();
 *   },
 * });
 */
export async function withCleanup<T>(
  fn: (cleanup: CleanupManager) => Promise<T>
): Promise<T> {
  const cleanup = createCleanupManager();
  try {
    return await fn(cleanup);
  } finally {
    await cleanup.execute();
  }
}

/**
 * Data cleanup patterns
 */
export const CLEANUP_PATTERNS = {
  // Team names created by tests
  testTeam: /^Test Team \d+_/,
  // API keys created by tests
  testApiKey: /^Test API Key \d+_/,
  // Test emails
  testEmail: /^test_\d+_[a-z0-9]+@/,
};

/**
 * Check if resource matches test pattern
 */
export function isTestResource(name: string, pattern: keyof typeof CLEANUP_PATTERNS): boolean {
  return CLEANUP_PATTERNS[pattern].test(name);
}

/**
 * Example usage:
 *
 * import { createCleanupManager, ApiCleanup, UiCleanup } from '../utils/cleanup';
 *
 * test.describe('Team Management', () => {
 *   let cleanup: CleanupManager;
 *   let apiCleanup: ApiCleanup;
 *
 *   test.beforeEach(async ({ request }) => {
 *     cleanup = createCleanupManager();
 *     const token = await getToken();
 *     apiCleanup = new ApiCleanup(request, token, BASE_URL);
 *   });
 *
 *   test.afterEach(async () => {
 *     await cleanup.execute();
 *   });
 *
 *   test('should create team', async ({ page }) => {
 *     const teamId = await createTeam();
 *
 *     // Register cleanup
 *     cleanup.register('Delete test team', async () => {
 *       await apiCleanup.deleteTeam(teamId);
 *     });
 *
 *     // Test continues...
 *   });
 * });
 */
