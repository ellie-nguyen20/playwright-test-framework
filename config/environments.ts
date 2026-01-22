/**
 * Environment Configuration
 * Supports multiple environments: dev, staging, production
 */

export type Environment = 'dev' | 'staging' | 'production';

export interface EnvironmentConfig {
  name: Environment;
  consoleUrl: string;
  adminUrl: string;
  portalUrl: string;
  apiUrl: string;
}

const environments: Record<Environment, EnvironmentConfig> = {
  dev: {
    name: 'dev',
    consoleUrl: 'https://dev-console.meganova.ai',
    adminUrl: 'https://dev-admin.meganova.ai',
    portalUrl: 'https://dev-portal.meganova.ai',
    apiUrl: 'https://dev-portal-api.meganova.ai',
  },
  staging: {
    name: 'staging',
    consoleUrl: 'https://staging-console.meganova.ai',
    adminUrl: 'https://staging-admin.meganova.ai',
    portalUrl: 'https://staging-portal.meganova.ai',
    apiUrl: 'https://staging-portal-api.meganova.ai',
  },
  production: {
    name: 'production',
    consoleUrl: 'https://console.meganova.ai',
    adminUrl: 'https://admin.meganova.ai',
    portalUrl: 'https://portal.meganova.ai',
    apiUrl: 'https://portal-api.meganova.ai',
  },
};

/**
 * Get current environment from ENV variable
 * Default: 'dev'
 */
export function getCurrentEnvironment(): Environment {
  const env = process.env.TEST_ENV as Environment;
  if (env && environments[env]) {
    return env;
  }
  return 'dev';
}

/**
 * Get environment configuration
 */
export function getEnvConfig(env?: Environment): EnvironmentConfig {
  const targetEnv = env || getCurrentEnvironment();
  return environments[targetEnv];
}

/**
 * Get specific URL by type
 */
export function getUrl(type: 'console' | 'admin' | 'portal' | 'api', env?: Environment): string {
  const config = getEnvConfig(env);
  switch (type) {
    case 'console':
      return config.consoleUrl;
    case 'admin':
      return config.adminUrl;
    case 'portal':
      return config.portalUrl;
    case 'api':
      return config.apiUrl;
    default:
      return config.consoleUrl;
  }
}

export default environments;
