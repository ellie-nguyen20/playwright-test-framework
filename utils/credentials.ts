/**
 * Secure Credentials Management
 * Provides secure access to credentials from environment variables
 */
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

/**
 * User credentials interface
 */
export interface UserCredentials {
  email: string;
  password: string;
  username?: string;
}

/**
 * Admin credentials interface
 */
export interface AdminCredentials {
  email: string;
  password: string;
}

/**
 * All credentials interface
 */
export interface AllCredentials {
  valid: UserCredentials;
  invalid: UserCredentials;
  account: UserCredentials & { newPassword: string; updateUsername: string };
  valid1: UserCredentials;
  valid2: UserCredentials;
  valid3: UserCredentials;
  valid4: UserCredentials;
  valid5: UserCredentials;
  valid6: UserCredentials;
  admin?: AdminCredentials;
}

/**
 * Check if running in CI environment
 */
function isCI(): boolean {
  return !!process.env.CI;
}

/**
 * Get credentials from environment variables
 */
function getFromEnv(): Partial<AllCredentials> {
  const credentials: Partial<AllCredentials> = {};

  // Primary user
  if (process.env.TEST_USER_EMAIL && process.env.TEST_USER_PASSWORD) {
    credentials.valid = {
      email: process.env.TEST_USER_EMAIL,
      password: process.env.TEST_USER_PASSWORD,
      username: process.env.TEST_USER_USERNAME || 'Test User',
    };
  }

  // Invalid credentials for negative tests
  credentials.invalid = {
    email: process.env.TEST_INVALID_EMAIL || 'invalid@example.com',
    password: process.env.TEST_INVALID_PASSWORD || 'wrongpassword',
  };

  // Admin credentials
  if (process.env.TEST_ADMIN_EMAIL && process.env.TEST_ADMIN_PASSWORD) {
    credentials.admin = {
      email: process.env.TEST_ADMIN_EMAIL,
      password: process.env.TEST_ADMIN_PASSWORD,
    };
  }

  // Additional test users
  for (let i = 1; i <= 6; i++) {
    const email = process.env[`TEST_USER${i}_EMAIL`];
    const password = process.env[`TEST_USER${i}_PASSWORD`];
    const username = process.env[`TEST_USER${i}_USERNAME`];
    if (email && password) {
      (credentials as any)[`valid${i}`] = { email, password, username };
    }
  }

  return credentials;
}

/**
 * Get credentials from file (development only)
 */
function getFromFile(): AllCredentials | null {
  const filePath = join(process.cwd(), 'fixtures', 'credential.json');

  if (!existsSync(filePath)) {
    return null;
  }

  try {
    const content = readFileSync(filePath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    console.warn('Failed to read credentials file:', error);
    return null;
  }
}

/**
 * Mask credential for logging
 */
export function maskCredential(value: string): string {
  if (!value || value.length < 4) {
    return '****';
  }
  return value.substring(0, 2) + '*'.repeat(value.length - 4) + value.substring(value.length - 2);
}

/**
 * Validate credentials object
 */
function validateCredentials(creds: Partial<AllCredentials>): void {
  if (!creds.valid?.email || !creds.valid?.password) {
    throw new Error(
      'Valid user credentials not found. Set TEST_USER_EMAIL and TEST_USER_PASSWORD environment variables.'
    );
  }
}

/**
 * Get all credentials
 * Priority: Environment variables > File
 */
export function getCredentials(): AllCredentials {
  // Try environment variables first
  const envCreds = getFromEnv();

  // If in CI, only use environment variables
  if (isCI()) {
    validateCredentials(envCreds);
    return envCreds as AllCredentials;
  }

  // In development, merge with file
  const fileCreds = getFromFile();

  if (fileCreds) {
    // Merge: env overrides file
    return {
      ...fileCreds,
      ...envCreds,
      valid: { ...fileCreds.valid, ...envCreds.valid },
    } as AllCredentials;
  }

  // Fallback to env only
  validateCredentials(envCreds);
  return envCreds as AllCredentials;
}

/**
 * Get valid user credentials
 */
export function getValidCredentials(): UserCredentials {
  return getCredentials().valid;
}

/**
 * Get invalid credentials for negative tests
 */
export function getInvalidCredentials(): UserCredentials {
  return getCredentials().invalid;
}

/**
 * Get admin credentials
 */
export function getAdminCredentials(): AdminCredentials {
  const creds = getCredentials();
  if (!creds.admin) {
    throw new Error(
      'Admin credentials not found. Set TEST_ADMIN_EMAIL and TEST_ADMIN_PASSWORD environment variables.'
    );
  }
  return creds.admin;
}

/**
 * Get team test user credentials by index (1-6)
 */
export function getTeamUserCredentials(index: number): UserCredentials {
  if (index < 1 || index > 6) {
    throw new Error('User index must be between 1 and 6');
  }

  const creds = getCredentials();
  const key = `valid${index}` as keyof AllCredentials;
  const user = creds[key] as UserCredentials | undefined;

  if (!user) {
    throw new Error(`Team user ${index} credentials not found`);
  }

  return user;
}

/**
 * Get account test credentials
 */
export function getAccountCredentials(): UserCredentials & {
  newPassword: string;
  updateUsername: string;
} {
  return getCredentials().account;
}

/**
 * Safe credential logging
 */
export function logCredentials(creds: UserCredentials): Record<string, string> {
  return {
    email: maskCredential(creds.email),
    password: '********',
    username: creds.username || 'N/A',
  };
}

/**
 * Environment variable names for reference
 */
export const ENV_VARS = {
  // Primary user
  TEST_USER_EMAIL: 'TEST_USER_EMAIL',
  TEST_USER_PASSWORD: 'TEST_USER_PASSWORD',
  TEST_USER_USERNAME: 'TEST_USER_USERNAME',

  // Admin
  TEST_ADMIN_EMAIL: 'TEST_ADMIN_EMAIL',
  TEST_ADMIN_PASSWORD: 'TEST_ADMIN_PASSWORD',

  // Additional users (1-6)
  TEST_USER1_EMAIL: 'TEST_USER1_EMAIL',
  TEST_USER1_PASSWORD: 'TEST_USER1_PASSWORD',
  // ... etc
} as const;

/**
 * Example GitHub Actions secrets setup:
 *
 * env:
 *   TEST_USER_EMAIL: ${{ secrets.TEST_USER_EMAIL }}
 *   TEST_USER_PASSWORD: ${{ secrets.TEST_USER_PASSWORD }}
 *   TEST_ADMIN_EMAIL: ${{ secrets.TEST_ADMIN_EMAIL }}
 *   TEST_ADMIN_PASSWORD: ${{ secrets.TEST_ADMIN_PASSWORD }}
 */
