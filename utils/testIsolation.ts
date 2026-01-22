/**
 * Parallel Test Isolation Utilities
 * Provides unique identifiers and isolation mechanisms for parallel test execution
 */
import { test as base, TestInfo } from '@playwright/test';
import { randomBytes } from 'crypto';

/**
 * Generate unique ID with high entropy
 */
export function generateUniqueId(): string {
  const timestamp = Date.now().toString(36);
  const random = randomBytes(4).toString('hex');
  return `${timestamp}_${random}`;
}

/**
 * Generate unique resource name
 */
export function uniqueName(prefix: string): string {
  return `${prefix}_${generateUniqueId()}`;
}

/**
 * Generate unique email
 */
export function uniqueEmail(domain: string = 'test.example.com'): string {
  return `test_${generateUniqueId()}@${domain}`;
}

/**
 * Generate unique team name
 */
export function uniqueTeamName(baseName: string = 'Test Team'): string {
  return `${baseName} ${generateUniqueId()}`;
}

/**
 * Generate unique API key name
 */
export function uniqueApiKeyName(baseName: string = 'Test API Key'): string {
  return `${baseName} ${generateUniqueId()}`;
}

/**
 * Generate unique project name
 */
export function uniqueProjectName(baseName: string = 'Test Project'): string {
  return `${baseName} ${generateUniqueId()}`;
}

/**
 * Test isolation context
 */
export interface TestIsolationContext {
  testId: string;
  workerId: number;
  projectName: string;
  testName: string;
  retryCount: number;
}

/**
 * Get test isolation context from TestInfo
 */
export function getTestContext(testInfo: TestInfo): TestIsolationContext {
  return {
    testId: testInfo.testId,
    workerId: testInfo.parallelIndex,
    projectName: testInfo.project.name,
    testName: testInfo.title,
    retryCount: testInfo.retry,
  };
}

/**
 * Create worker-specific unique name
 */
export function workerUniqueName(testInfo: TestInfo, prefix: string): string {
  const workerId = testInfo.parallelIndex;
  return `${prefix}_w${workerId}_${generateUniqueId()}`;
}

/**
 * Test data factory for isolated test data
 */
export class TestDataFactory {
  private testId: string;
  private workerId: number;
  private createdResources: Map<string, string[]> = new Map();

  constructor(testInfo: TestInfo) {
    this.testId = testInfo.testId;
    this.workerId = testInfo.parallelIndex;
  }

  /**
   * Generate unique name and track it
   */
  private generateAndTrack(type: string, prefix: string): string {
    const name = `${prefix}_w${this.workerId}_${generateUniqueId()}`;
    const resources = this.createdResources.get(type) || [];
    resources.push(name);
    this.createdResources.set(type, resources);
    return name;
  }

  /**
   * Create unique team name
   */
  createTeamName(baseName: string = 'Test Team'): string {
    return this.generateAndTrack('team', baseName);
  }

  /**
   * Create unique user email
   */
  createUserEmail(domain: string = 'test.example.com'): string {
    const email = `test_w${this.workerId}_${generateUniqueId()}@${domain}`;
    const resources = this.createdResources.get('email') || [];
    resources.push(email);
    this.createdResources.set('email', resources);
    return email;
  }

  /**
   * Create unique API key name
   */
  createApiKeyName(baseName: string = 'Test API Key'): string {
    return this.generateAndTrack('apiKey', baseName);
  }

  /**
   * Create unique project name
   */
  createProjectName(baseName: string = 'Test Project'): string {
    return this.generateAndTrack('project', baseName);
  }

  /**
   * Get all created resources by type
   */
  getCreatedResources(type: string): string[] {
    return this.createdResources.get(type) || [];
  }

  /**
   * Get all created resources
   */
  getAllCreatedResources(): Map<string, string[]> {
    return new Map(this.createdResources);
  }

  /**
   * Clear tracked resources
   */
  clearTracking(): void {
    this.createdResources.clear();
  }
}

/**
 * Extended test with isolation context
 */
export const test = base.extend<{
  testData: TestDataFactory;
  isolationContext: TestIsolationContext;
}>({
  testData: async ({}, use, testInfo) => {
    const factory = new TestDataFactory(testInfo);
    await use(factory);
    // Optionally log created resources after test
    const resources = factory.getAllCreatedResources();
    if (resources.size > 0) {
      console.log(`Test created resources: ${JSON.stringify(Object.fromEntries(resources))}`);
    }
  },

  isolationContext: async ({}, use, testInfo) => {
    await use(getTestContext(testInfo));
  },
});

/**
 * Mutex for critical sections in parallel tests
 */
export class TestMutex {
  private locks: Map<string, Promise<void>> = new Map();

  async acquire(key: string): Promise<() => void> {
    // Wait for existing lock
    while (this.locks.has(key)) {
      await this.locks.get(key);
    }

    // Create new lock
    let release: () => void;
    const lockPromise = new Promise<void>((resolve) => {
      release = () => {
        this.locks.delete(key);
        resolve();
      };
    });

    this.locks.set(key, lockPromise);
    return release!;
  }

  async withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const release = await this.acquire(key);
    try {
      return await fn();
    } finally {
      release();
    }
  }
}

/**
 * Global mutex instance
 */
export const globalMutex = new TestMutex();

/**
 * Resource pool for shared test resources
 */
export class ResourcePool<T> {
  private available: T[] = [];
  private inUse: Set<T> = new Set();

  constructor(resources: T[]) {
    this.available = [...resources];
  }

  async acquire(): Promise<T> {
    // Wait for available resource
    while (this.available.length === 0) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    const resource = this.available.shift()!;
    this.inUse.add(resource);
    return resource;
  }

  release(resource: T): void {
    if (this.inUse.has(resource)) {
      this.inUse.delete(resource);
      this.available.push(resource);
    }
  }

  get availableCount(): number {
    return this.available.length;
  }

  get inUseCount(): number {
    return this.inUse.size;
  }
}

/**
 * Create user pool for parallel tests
 */
export function createUserPool(
  users: Array<{ email: string; password: string }>
): ResourcePool<{ email: string; password: string }> {
  return new ResourcePool(users);
}

/**
 * Isolated storage key generator
 */
export function isolatedStorageKey(testInfo: TestInfo, key: string): string {
  return `${testInfo.testId}_${key}`;
}

/**
 * Example usage:
 *
 * import { test, uniqueTeamName, TestDataFactory } from '../utils/testIsolation';
 *
 * test('should create team @parallel', async ({ page, testData }) => {
 *   // Each parallel worker gets unique names
 *   const teamName = testData.createTeamName('My Team');
 *   const apiKeyName = testData.createApiKeyName();
 *
 *   // Create team with unique name
 *   await page.fill('[name="teamName"]', teamName);
 *   await page.click('button[type="submit"]');
 *
 *   // Cleanup will know what to delete
 *   const createdTeams = testData.getCreatedResources('team');
 * });
 *
 * // Using mutex for critical sections
 * test('should update shared resource', async ({ page }) => {
 *   await globalMutex.withLock('shared-resource', async () => {
 *     // Only one test can run this at a time
 *     await page.goto('/shared-resource');
 *     await page.click('button.update');
 *   });
 * });
 */
