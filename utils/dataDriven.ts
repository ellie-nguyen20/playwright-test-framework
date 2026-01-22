/**
 * Data-Driven Testing Utilities
 * Supports parameterized tests with multiple data sets
 */
import { test } from '@playwright/test';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

/**
 * Test case interface for data-driven tests
 */
export interface TestCase<T = Record<string, any>> {
  name: string;
  data: T;
  tags?: string[];
  skip?: boolean;
  only?: boolean;
}

/**
 * Load test data from JSON file
 */
export function loadTestCases<T>(filename: string): TestCase<T>[] {
  const filePath = join(process.cwd(), 'fixtures', 'test-data', filename);
  if (!existsSync(filePath)) {
    throw new Error(`Test data file not found: ${filePath}`);
  }
  const content = readFileSync(filePath, 'utf-8');
  return JSON.parse(content);
}

/**
 * Load test data from CSV file
 */
export function loadTestCasesFromCsv<T>(filename: string): TestCase<T>[] {
  const filePath = join(process.cwd(), 'fixtures', 'test-data', filename);
  if (!existsSync(filePath)) {
    throw new Error(`Test data file not found: ${filePath}`);
  }
  const content = readFileSync(filePath, 'utf-8');
  const lines = content.trim().split('\n');
  const headers = lines[0].split(',').map((h) => h.trim());

  return lines.slice(1).map((line, index) => {
    const values = line.split(',').map((v) => v.trim());
    const data: Record<string, string> = {};
    headers.forEach((header, i) => {
      data[header] = values[i] || '';
    });
    return {
      name: `Test case ${index + 1}`,
      data: data as T,
    };
  });
}

/**
 * Run data-driven tests
 * Usage:
 * dataDrivenTest('Login tests', loginTestCases, async ({ page }, testCase) => {
 *   // test implementation
 * });
 */
export function dataDrivenTest<T>(
  suiteName: string,
  testCases: TestCase<T>[],
  testFn: (fixtures: { page: any }, testCase: TestCase<T>) => Promise<void>
): void {
  test.describe(suiteName, () => {
    for (const testCase of testCases) {
      if (testCase.skip) {
        test.skip(`${testCase.name}`, async ({ page }) => {
          await testFn({ page }, testCase);
        });
      } else if (testCase.only) {
        test.only(`${testCase.name}`, async ({ page }) => {
          await testFn({ page }, testCase);
        });
      } else {
        test(`${testCase.name}`, async ({ page }) => {
          await testFn({ page }, testCase);
        });
      }
    }
  });
}

/**
 * Create test cases from simple data array
 */
export function createTestCases<T>(
  data: T[],
  nameGenerator: (item: T, index: number) => string
): TestCase<T>[] {
  return data.map((item, index) => ({
    name: nameGenerator(item, index),
    data: item,
  }));
}

/**
 * Filter test cases by tags
 */
export function filterByTags<T>(
  testCases: TestCase<T>[],
  includeTags: string[],
  excludeTags: string[] = []
): TestCase<T>[] {
  return testCases.filter((tc) => {
    const tags = tc.tags || [];
    const hasIncludedTag = includeTags.length === 0 || includeTags.some((t) => tags.includes(t));
    const hasExcludedTag = excludeTags.some((t) => tags.includes(t));
    return hasIncludedTag && !hasExcludedTag;
  });
}

/**
 * Login test data interface
 */
export interface LoginTestData {
  email: string;
  password: string;
  expectedResult: 'success' | 'error';
  errorMessage?: string;
}

/**
 * Payment test data interface
 */
export interface PaymentTestData {
  cardNumber: string;
  expiration: string;
  cvc: string;
  cardholderName: string;
  expectedResult: 'success' | 'declined' | 'error';
  declineReason?: string;
}

/**
 * User registration test data interface
 */
export interface RegistrationTestData {
  email: string;
  password: string;
  confirmPassword: string;
  username: string;
  expectedResult: 'success' | 'error';
  errorMessage?: string;
}

/**
 * Predefined login test cases
 */
export const LOGIN_TEST_CASES: TestCase<LoginTestData>[] = [
  {
    name: 'Valid credentials - successful login',
    data: {
      email: 'valid@example.com',
      password: 'validPassword123',
      expectedResult: 'success',
    },
    tags: ['smoke', 'critical'],
  },
  {
    name: 'Invalid email format',
    data: {
      email: 'invalid-email',
      password: 'password123',
      expectedResult: 'error',
      errorMessage: 'Invalid email format',
    },
    tags: ['negative'],
  },
  {
    name: 'Empty email field',
    data: {
      email: '',
      password: 'password123',
      expectedResult: 'error',
      errorMessage: 'Email is required',
    },
    tags: ['negative', 'validation'],
  },
  {
    name: 'Empty password field',
    data: {
      email: 'valid@example.com',
      password: '',
      expectedResult: 'error',
      errorMessage: 'Password is required',
    },
    tags: ['negative', 'validation'],
  },
  {
    name: 'Wrong password',
    data: {
      email: 'valid@example.com',
      password: 'wrongPassword',
      expectedResult: 'error',
      errorMessage: 'Invalid credentials',
    },
    tags: ['negative', 'security'],
  },
  {
    name: 'Non-existent user',
    data: {
      email: 'nonexistent@example.com',
      password: 'password123',
      expectedResult: 'error',
      errorMessage: 'User not found',
    },
    tags: ['negative'],
  },
];

/**
 * Predefined payment test cases using Stripe test cards
 */
export const PAYMENT_TEST_CASES: TestCase<PaymentTestData>[] = [
  {
    name: 'Visa - Successful payment',
    data: {
      cardNumber: '4242424242424242',
      expiration: '1230',
      cvc: '123',
      cardholderName: 'Test User',
      expectedResult: 'success',
    },
    tags: ['smoke', 'payment', 'visa'],
  },
  {
    name: 'Mastercard - Successful payment',
    data: {
      cardNumber: '5555555555554444',
      expiration: '1230',
      cvc: '123',
      cardholderName: 'Test User',
      expectedResult: 'success',
    },
    tags: ['payment', 'mastercard'],
  },
  {
    name: 'American Express - Successful payment',
    data: {
      cardNumber: '378282246310005',
      expiration: '1230',
      cvc: '1234',
      cardholderName: 'Test User',
      expectedResult: 'success',
    },
    tags: ['payment', 'amex'],
  },
  {
    name: 'Generic decline',
    data: {
      cardNumber: '4000000000000002',
      expiration: '1230',
      cvc: '123',
      cardholderName: 'Test User',
      expectedResult: 'declined',
      declineReason: 'Your card was declined',
    },
    tags: ['payment', 'negative', 'decline'],
  },
  {
    name: 'Insufficient funds',
    data: {
      cardNumber: '4000000000009995',
      expiration: '1230',
      cvc: '123',
      cardholderName: 'Test User',
      expectedResult: 'declined',
      declineReason: 'Insufficient funds',
    },
    tags: ['payment', 'negative', 'decline'],
  },
  {
    name: 'Expired card',
    data: {
      cardNumber: '4000000000000069',
      expiration: '1220',
      cvc: '123',
      cardholderName: 'Test User',
      expectedResult: 'declined',
      declineReason: 'Your card has expired',
    },
    tags: ['payment', 'negative', 'expired'],
  },
  {
    name: 'Incorrect CVC',
    data: {
      cardNumber: '4000000000000127',
      expiration: '1230',
      cvc: '999',
      cardholderName: 'Test User',
      expectedResult: 'declined',
      declineReason: 'Incorrect CVC',
    },
    tags: ['payment', 'negative', 'cvc'],
  },
];

/**
 * Combine multiple test case arrays
 */
export function combineTestCases<T>(...arrays: TestCase<T>[][]): TestCase<T>[] {
  return arrays.flat();
}

/**
 * Generate permutations for combinatorial testing
 */
export function generatePermutations<T extends Record<string, any[]>>(
  params: T
): Array<{ [K in keyof T]: T[K][number] }> {
  const keys = Object.keys(params) as (keyof T)[];
  const result: Array<{ [K in keyof T]: T[K][number] }> = [];

  function generate(current: Partial<{ [K in keyof T]: T[K][number] }>, keyIndex: number) {
    if (keyIndex === keys.length) {
      result.push(current as { [K in keyof T]: T[K][number] });
      return;
    }

    const key = keys[keyIndex];
    for (const value of params[key]) {
      generate({ ...current, [key]: value }, keyIndex + 1);
    }
  }

  generate({}, 0);
  return result;
}
