/**
 * API Contract Testing Utilities
 * Provides schema validation for API responses
 */
import { z } from 'zod';
import { expect } from '@playwright/test';
import { logger } from './logger';

/**
 * Common response schemas
 */

// Pagination schema
export const PaginationSchema = z.object({
  page: z.number(),
  pageSize: z.number(),
  totalItems: z.number(),
  totalPages: z.number(),
});

// Error response schema
export const ErrorResponseSchema = z.object({
  error: z.string(),
  message: z.string(),
  statusCode: z.number(),
  timestamp: z.string().optional(),
});

// Success response wrapper
export const SuccessResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    success: z.literal(true),
    data: dataSchema,
    message: z.string().optional(),
  });

// API response wrapper (can be success or error)
export const ApiResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.union([
    SuccessResponseSchema(dataSchema),
    ErrorResponseSchema,
  ]);

/**
 * User schemas
 */
export const UserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  username: z.string(),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
  role: z.enum(['user', 'admin', 'moderator']).optional(),
  isActive: z.boolean().optional(),
});

export const UserListSchema = z.array(UserSchema);

export const UserProfileSchema = UserSchema.extend({
  avatar: z.string().url().nullable().optional(),
  bio: z.string().nullable().optional(),
  settings: z.record(z.unknown()).optional(),
});

/**
 * Team schemas
 */
export const TeamMemberSchema = z.object({
  id: z.string(),
  userId: z.string(),
  email: z.string().email(),
  username: z.string().optional(),
  role: z.enum(['owner', 'admin', 'member', 'viewer']),
  joinedAt: z.string().datetime().optional(),
});

export const TeamSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable().optional(),
  ownerId: z.string(),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
  members: z.array(TeamMemberSchema).optional(),
  memberCount: z.number().optional(),
});

export const TeamListSchema = z.array(TeamSchema);

/**
 * API Key schemas
 */
export const ApiKeySchema = z.object({
  id: z.string(),
  name: z.string(),
  key: z.string().optional(), // Only returned on creation
  prefix: z.string().optional(),
  createdAt: z.string().datetime().optional(),
  lastUsedAt: z.string().datetime().nullable().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  isActive: z.boolean().optional(),
});

export const ApiKeyListSchema = z.array(ApiKeySchema);

/**
 * Billing schemas
 */
export const PaymentMethodSchema = z.object({
  id: z.string(),
  type: z.enum(['card', 'paypal', 'bank']),
  last4: z.string().optional(),
  brand: z.string().optional(),
  expiryMonth: z.number().optional(),
  expiryYear: z.number().optional(),
  isDefault: z.boolean(),
  createdAt: z.string().datetime().optional(),
});

export const InvoiceSchema = z.object({
  id: z.string(),
  amount: z.number(),
  currency: z.string(),
  status: z.enum(['draft', 'open', 'paid', 'void', 'uncollectible']),
  createdAt: z.string().datetime(),
  dueDate: z.string().datetime().optional(),
  paidAt: z.string().datetime().nullable().optional(),
});

export const SubscriptionSchema = z.object({
  id: z.string(),
  planId: z.string(),
  planName: z.string(),
  status: z.enum(['active', 'canceled', 'past_due', 'trialing', 'paused']),
  currentPeriodStart: z.string().datetime(),
  currentPeriodEnd: z.string().datetime(),
  cancelAtPeriodEnd: z.boolean(),
});

/**
 * Usage/Dashboard schemas
 */
export const UsageMetricsSchema = z.object({
  period: z.string(),
  apiCalls: z.number(),
  computeHours: z.number().optional(),
  storageBytes: z.number().optional(),
  bandwidthBytes: z.number().optional(),
});

export const DashboardStatsSchema = z.object({
  totalApiCalls: z.number(),
  totalTeams: z.number(),
  totalApiKeys: z.number(),
  currentBalance: z.number().optional(),
  usageThisMonth: UsageMetricsSchema.optional(),
});

/**
 * Auth schemas
 */
export const LoginResponseSchema = z.object({
  data: z.object({
    jwtToken: z.string(),
    refreshToken: z.string().optional(),
    expiresIn: z.number().optional(),
    user: UserSchema.optional(),
  }),
});

export const TokenRefreshSchema = z.object({
  accessToken: z.string(),
  expiresIn: z.number(),
});

/**
 * Contract validator class
 */
export class ContractValidator {
  private errors: string[] = [];

  /**
   * Validate response against schema
   */
  validate<T>(data: unknown, schema: z.ZodSchema<T>, context?: string): T {
    try {
      const result = schema.parse(data);
      logger.debug(`Contract validation passed${context ? `: ${context}` : ''}`);
      return result;
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errorMessages = error.errors.map(
          (e) => `${e.path.join('.')}: ${e.message}`
        );
        this.errors.push(...errorMessages);
        logger.error(`Contract validation failed${context ? `: ${context}` : ''}`, {
          errors: errorMessages,
        });
        throw new Error(`Contract validation failed:\n${errorMessages.join('\n')}`);
      }
      throw error;
    }
  }

  /**
   * Validate response and return result without throwing
   */
  safeValidate<T>(
    data: unknown,
    schema: z.ZodSchema<T>
  ): { success: true; data: T } | { success: false; errors: string[] } {
    const result = schema.safeParse(data);
    if (result.success) {
      return { success: true, data: result.data };
    }
    const errors = result.error.errors.map((e) => `${e.path.join('.')}: ${e.message}`);
    return { success: false, errors };
  }

  /**
   * Assert API response matches schema
   */
  async assertResponse<T>(
    response: { json: () => Promise<any>; status: () => number },
    schema: z.ZodSchema<T>,
    expectedStatus: number = 200
  ): Promise<T> {
    const status = response.status();
    expect(status, `Expected status ${expectedStatus}, got ${status}`).toBe(expectedStatus);

    const body = await response.json();
    return this.validate(body, schema, `Response status ${status}`);
  }

  /**
   * Get accumulated errors
   */
  getErrors(): string[] {
    return [...this.errors];
  }

  /**
   * Clear errors
   */
  clearErrors(): void {
    this.errors = [];
  }

  /**
   * Check if there are any errors
   */
  hasErrors(): boolean {
    return this.errors.length > 0;
  }
}

/**
 * Create contract validator instance
 */
export function createContractValidator(): ContractValidator {
  return new ContractValidator();
}

/**
 * Quick validation helper
 */
export function validateContract<T>(data: unknown, schema: z.ZodSchema<T>): T {
  return schema.parse(data);
}

/**
 * Create custom schema from example data
 */
export function schemaFromExample<T extends Record<string, unknown>>(
  example: T
): z.ZodObject<any> {
  const shape: Record<string, z.ZodTypeAny> = {};

  for (const [key, value] of Object.entries(example)) {
    if (typeof value === 'string') {
      shape[key] = z.string();
    } else if (typeof value === 'number') {
      shape[key] = z.number();
    } else if (typeof value === 'boolean') {
      shape[key] = z.boolean();
    } else if (Array.isArray(value)) {
      shape[key] = z.array(z.unknown());
    } else if (value === null) {
      shape[key] = z.null();
    } else if (typeof value === 'object') {
      shape[key] = z.record(z.unknown());
    } else {
      shape[key] = z.unknown();
    }
  }

  return z.object(shape);
}

/**
 * Common validation patterns
 */
export const patterns = {
  uuid: z.string().uuid(),
  email: z.string().email(),
  url: z.string().url(),
  datetime: z.string().datetime(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  phone: z.string().regex(/^\+?[\d\s-()]+$/),
  currency: z.number().nonnegative(),
  percentage: z.number().min(0).max(100),
};

/**
 * Example usage:
 *
 * import { createContractValidator, UserSchema, TeamListSchema } from '../utils/apiContracts';
 *
 * test('API contract - get user', async ({ request }) => {
 *   const validator = createContractValidator();
 *
 *   const response = await request.get('/api/v1/user');
 *   const user = await validator.assertResponse(response, UserSchema);
 *
 *   expect(user.email).toContain('@');
 * });
 *
 * test('API contract - list teams', async ({ request }) => {
 *   const validator = createContractValidator();
 *
 *   const response = await request.get('/api/v1/teams');
 *   const teams = await validator.assertResponse(response, TeamListSchema);
 *
 *   expect(teams.length).toBeGreaterThan(0);
 * });
 */
