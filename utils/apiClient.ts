/**
 * API Client with Retry Logic
 * Provides robust API calls with exponential backoff and error handling
 */
import { APIRequestContext, APIResponse } from '@playwright/test';
import { logger, Logger } from './logger';
import { getEnvConfig } from '../config/environments';

/**
 * Retry configuration
 */
export interface RetryConfig {
  maxRetries: number;
  initialDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
  retryableStatusCodes: number[];
  retryOnNetworkError: boolean;
}

/**
 * Default retry configuration
 */
const defaultRetryConfig: RetryConfig = {
  maxRetries: 3,
  initialDelay: 1000,
  maxDelay: 10000,
  backoffMultiplier: 2,
  retryableStatusCodes: [408, 429, 500, 502, 503, 504],
  retryOnNetworkError: true,
};

/**
 * API request options
 */
export interface ApiRequestOptions {
  headers?: Record<string, string>;
  data?: any;
  params?: Record<string, string>;
  timeout?: number;
  retry?: Partial<RetryConfig>;
}

/**
 * API response wrapper
 */
export interface ApiResult<T = any> {
  success: boolean;
  status: number;
  data: T | null;
  error: string | null;
  retries: number;
  duration: number;
}

/**
 * Sleep utility
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Calculate delay with jitter
 */
function calculateDelay(
  attempt: number,
  config: RetryConfig
): number {
  const delay = Math.min(
    config.initialDelay * Math.pow(config.backoffMultiplier, attempt),
    config.maxDelay
  );
  // Add jitter (±25%)
  const jitter = delay * 0.25 * (Math.random() * 2 - 1);
  return Math.round(delay + jitter);
}

/**
 * Check if status code is retryable
 */
function isRetryableStatus(status: number, config: RetryConfig): boolean {
  return config.retryableStatusCodes.includes(status);
}

/**
 * API Client class with retry logic
 */
export class ApiClient {
  private request: APIRequestContext;
  private baseUrl: string;
  private defaultHeaders: Record<string, string>;
  private retryConfig: RetryConfig;
  private log: Logger;

  constructor(
    request: APIRequestContext,
    options: {
      baseUrl?: string;
      defaultHeaders?: Record<string, string>;
      retryConfig?: Partial<RetryConfig>;
    } = {}
  ) {
    this.request = request;
    this.baseUrl = options.baseUrl || getEnvConfig().apiUrl;
    this.defaultHeaders = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...options.defaultHeaders,
    };
    this.retryConfig = { ...defaultRetryConfig, ...options.retryConfig };
    this.log = logger.child('ApiClient');
  }

  /**
   * Set authorization token
   */
  setToken(token: string): void {
    this.defaultHeaders['Authorization'] = `Bearer ${token}`;
  }

  /**
   * Clear authorization token
   */
  clearToken(): void {
    delete this.defaultHeaders['Authorization'];
  }

  /**
   * Build full URL
   */
  private buildUrl(endpoint: string, params?: Record<string, string>): string {
    const url = new URL(endpoint, this.baseUrl);
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        url.searchParams.append(key, value);
      });
    }
    return url.toString();
  }

  /**
   * Execute request with retry logic
   */
  private async executeWithRetry<T>(
    method: string,
    endpoint: string,
    options: ApiRequestOptions = {}
  ): Promise<ApiResult<T>> {
    const config = { ...this.retryConfig, ...options.retry };
    const url = this.buildUrl(endpoint, options.params);
    const headers = { ...this.defaultHeaders, ...options.headers };
    const startTime = Date.now();
    let lastError: Error | null = null;
    let lastResponse: APIResponse | null = null;

    for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
      try {
        this.log.apiRequest(method, url, options.data);

        const requestOptions: any = {
          headers,
          timeout: options.timeout || 30000,
        };

        if (options.data) {
          requestOptions.data = options.data;
        }

        let response: APIResponse;

        switch (method.toUpperCase()) {
          case 'GET':
            response = await this.request.get(url, requestOptions);
            break;
          case 'POST':
            response = await this.request.post(url, requestOptions);
            break;
          case 'PUT':
            response = await this.request.put(url, requestOptions);
            break;
          case 'PATCH':
            response = await this.request.patch(url, requestOptions);
            break;
          case 'DELETE':
            response = await this.request.delete(url, requestOptions);
            break;
          default:
            throw new Error(`Unsupported HTTP method: ${method}`);
        }

        lastResponse = response;
        const status = response.status();

        // Check if we should retry
        if (isRetryableStatus(status, config) && attempt < config.maxRetries) {
          const delay = calculateDelay(attempt, config);
          this.log.warn(
            `Request failed with status ${status}, retrying in ${delay}ms (attempt ${attempt + 1}/${config.maxRetries})`,
            { url, status }
          );
          await sleep(delay);
          continue;
        }

        // Parse response
        let data: T | null = null;
        try {
          const text = await response.text();
          if (text) {
            data = JSON.parse(text);
          }
        } catch {
          // Response is not JSON
        }

        const duration = Date.now() - startTime;
        this.log.apiResponse(status, url);

        return {
          success: status >= 200 && status < 300,
          status,
          data,
          error: status >= 400 ? `HTTP ${status}` : null,
          retries: attempt,
          duration,
        };
      } catch (error) {
        lastError = error as Error;

        if (config.retryOnNetworkError && attempt < config.maxRetries) {
          const delay = calculateDelay(attempt, config);
          this.log.warn(
            `Network error, retrying in ${delay}ms (attempt ${attempt + 1}/${config.maxRetries})`,
            { url, error: lastError.message }
          );
          await sleep(delay);
          continue;
        }
      }
    }

    const duration = Date.now() - startTime;
    this.log.error(`Request failed after ${config.maxRetries} retries`, {
      url,
      error: lastError?.message,
    });

    return {
      success: false,
      status: lastResponse?.status() || 0,
      data: null,
      error: lastError?.message || 'Request failed',
      retries: config.maxRetries,
      duration,
    };
  }

  /**
   * GET request
   */
  async get<T>(endpoint: string, options?: ApiRequestOptions): Promise<ApiResult<T>> {
    return this.executeWithRetry<T>('GET', endpoint, options);
  }

  /**
   * POST request
   */
  async post<T>(endpoint: string, data?: any, options?: ApiRequestOptions): Promise<ApiResult<T>> {
    return this.executeWithRetry<T>('POST', endpoint, { ...options, data });
  }

  /**
   * PUT request
   */
  async put<T>(endpoint: string, data?: any, options?: ApiRequestOptions): Promise<ApiResult<T>> {
    return this.executeWithRetry<T>('PUT', endpoint, { ...options, data });
  }

  /**
   * PATCH request
   */
  async patch<T>(endpoint: string, data?: any, options?: ApiRequestOptions): Promise<ApiResult<T>> {
    return this.executeWithRetry<T>('PATCH', endpoint, { ...options, data });
  }

  /**
   * DELETE request
   */
  async delete<T>(endpoint: string, options?: ApiRequestOptions): Promise<ApiResult<T>> {
    return this.executeWithRetry<T>('DELETE', endpoint, options);
  }

  /**
   * Health check
   */
  async healthCheck(endpoint: string = '/health'): Promise<boolean> {
    const result = await this.get(endpoint, {
      retry: { maxRetries: 1 },
    });
    return result.success;
  }
}

/**
 * Login with retry and get token
 */
export async function loginWithRetry(
  request: APIRequestContext,
  username: string,
  password: string,
  options: Partial<RetryConfig> = {}
): Promise<string> {
  const client = new ApiClient(request, { retryConfig: options });
  const envConfig = getEnvConfig();

  const formData = new URLSearchParams();
  formData.append('username', username);
  formData.append('password', password);

  const result = await client.post<{ data: { jwtToken: string } }>(
    `${envConfig.apiUrl}/api/v1/login`,
    formData.toString(),
    {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    }
  );

  if (!result.success || !result.data) {
    throw new Error(`Login failed: ${result.error}`);
  }

  return result.data.data.jwtToken;
}

/**
 * Create API client factory
 */
export function createApiClient(
  request: APIRequestContext,
  token?: string
): ApiClient {
  const client = new ApiClient(request);
  if (token) {
    client.setToken(token);
  }
  return client;
}
