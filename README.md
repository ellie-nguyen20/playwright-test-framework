# MegaNova Playwright Test Framework

Comprehensive automated testing framework using Playwright for the MegaNova AI platform.

## Table of Contents

- [Quick Start](#quick-start)
- [Project Structure](#project-structure)
- [Configuration](#configuration)
- [Running Tests](#running-tests)
- [Test Tags](#test-tags)
- [Environment Setup](#environment-setup)
- [Utilities](#utilities)
- [Writing Tests](#writing-tests)
- [Best Practices](#best-practices)
- [CI/CD](#cicd)
- [Troubleshooting](#troubleshooting)

## Quick Start

```bash
# Install dependencies
npm install

# Setup environment (copy and edit .env)
cp .env.example .env

# Run all tests
npx playwright test

# Run with UI mode
npx playwright test --ui

# View report
npx playwright show-report
```

## Project Structure

```
Meganova-pw/
├── config/
│   └── environments.ts        # Multi-environment configuration
├── pages/
│   ├── user/                  # User console page objects
│   │   ├── BasePage.ts
│   │   ├── LoginPage.ts
│   │   ├── DashboardPage.ts
│   │   └── ...
│   └── admin/                 # Admin panel page objects
│       ├── AdminBasePage.ts
│       └── ...
├── tests/
│   ├── user/                  # User console tests
│   │   ├── *.spec.ts          # Regular tests
│   │   ├── *.user-setup.ts    # Auth setup
│   │   └── *.no-prefix-auth.ts # No-auth tests
│   ├── admin/                 # Admin panel tests
│   └── landing/               # Landing page tests
├── utils/
│   ├── helpers.ts             # General helpers
│   ├── assertions.ts          # Custom assertions
│   ├── logger.ts              # Logging system
│   ├── apiClient.ts           # API client with retry
│   ├── credentials.ts         # Secure credential management
│   ├── dataDriven.ts          # Data-driven testing
│   ├── tags.ts                # Test tagging system
│   ├── visualTesting.ts       # Visual regression testing
│   ├── cleanup.ts             # Test cleanup utilities
│   ├── testIsolation.ts       # Parallel test isolation
│   └── apiContracts.ts        # API schema validation
├── fixtures/
│   ├── testFixtures.ts        # Custom Playwright fixtures
│   ├── credential.json        # Test credentials (local only)
│   └── test-data/             # Test data files
├── constants/
│   ├── user-endpoints.ts
│   └── admin-endpoints.ts
├── .github/workflows/
│   └── playwright.yml         # CI/CD pipeline
├── playwright.config.ts       # Playwright configuration
├── .env.example               # Environment template
└── README.md
```

## Configuration

### Environment Variables

Copy `.env.example` to `.env` and configure:

```bash
# Environment: dev | staging | production
TEST_ENV=dev

# Credentials
TEST_USER_EMAIL=your-email@example.com
TEST_USER_PASSWORD=your-password
TEST_ADMIN_EMAIL=admin@example.com
TEST_ADMIN_PASSWORD=admin-password
```

### Multi-Environment Support

```bash
# Run tests on different environments
TEST_ENV=dev npx playwright test
TEST_ENV=staging npx playwright test
TEST_ENV=production npx playwright test --grep @prod-safe
```

## Running Tests

### By Project

```bash
# User console tests (requires auth)
npx playwright test --project=user-tests

# Admin panel tests
npx playwright test --project=admin-tests

# Landing page tests (no auth)
npx playwright test --project=landing-tests

# API tests
npx playwright test --project=api

# Auth setup only
npx playwright test --project=user-setup
```

### By Tags

```bash
# Smoke tests
npx playwright test --grep @smoke

# Critical tests only
npx playwright test --grep @critical

# Exclude slow tests
npx playwright test --grep-invert @slow

# Multiple tags
npx playwright test --grep "@smoke|@critical"

# Payment + regression
npx playwright test --grep "@payment.*@regression"
```

### Other Options

```bash
# Headed mode
npx playwright test --headed

# Debug mode
npx playwright test --debug

# Specific file
npx playwright test tests/user/dashboard.spec.ts

# With workers
npx playwright test --workers=4
```

## Test Tags

Use tags in test titles for filtering:

```typescript
import { TAGS, tagged, smoke, critical } from '../utils/tags';

test(smoke('should login successfully'), async ({ page }) => {
  // @smoke tagged test
});

test(critical('should process payment'), async ({ page }) => {
  // @critical tagged test
});

test(tagged('should create team', TAGS.REGRESSION, TAGS.TEAM), async ({ page }) => {
  // @regression @team tagged test
});
```

### Available Tags

| Tag | Purpose |
|-----|---------|
| `@smoke` | Quick sanity tests |
| `@critical` | Must-pass tests |
| `@regression` | Full regression suite |
| `@payment` | Payment-related tests |
| `@auth` | Authentication tests |
| `@api` | API tests |
| `@slow` | Long-running tests |
| `@flaky` | Known flaky tests |
| `@prod-safe` | Safe for production |

## Utilities

### Helpers

```typescript
import {
  generateUniqueId,
  sleep,
  retry,
  setViewport,
  VIEWPORTS
} from '../utils/helpers';

// Generate unique names for parallel tests
const teamName = `Test Team ${generateUniqueId()}`;

// Retry flaky operations
const result = await retry(() => fetchData(), { retries: 3 });

// Responsive testing
await setViewport(page, 'mobile');
await setViewport(page, 'tablet');
await setViewport(page, 'desktop');
```

### Assertions

```typescript
import {
  assertVisible,
  assertUrl,
  assertToastMessage,
  assertTableHasRows
} from '../utils/assertions';

await assertVisible(page.locator('.dashboard'));
await assertUrl(page, /\/dashboard/);
await assertToastMessage(page, 'Success!');
```

### API Client with Retry

```typescript
import { createApiClient } from '../utils/apiClient';

const client = createApiClient(request, token);

// Automatic retry with exponential backoff
const result = await client.get('/api/users');
const created = await client.post('/api/teams', { name: 'Test Team' });
```

### Logging

```typescript
import { logger } from '../utils/logger';

logger.info('Test started');
logger.debug('Debug info', { data: someData });
logger.error('Test failed', { error: err.message });
```

### Visual Testing

```typescript
import { createVisualTester, RESPONSIVE_VIEWPORTS } from '../utils/visualTesting';

const visualTester = createVisualTester(page);

// Compare full page
await visualTester.comparePage('dashboard');

// Responsive comparison
await visualTester.compareResponsive('homepage', RESPONSIVE_VIEWPORTS);
```

### Test Cleanup

```typescript
import { createCleanupManager } from '../utils/cleanup';

const cleanup = createCleanupManager();

// Register cleanup actions
cleanup.register('Delete team', async () => {
  await apiClient.delete(`/teams/${teamId}`);
});

// Execute all cleanup in afterEach
test.afterEach(async () => {
  await cleanup.execute();
});
```

### API Contract Testing

```typescript
import { createContractValidator, UserSchema, TeamListSchema } from '../utils/apiContracts';

const validator = createContractValidator();

// Validate API response schema
const user = await validator.assertResponse(response, UserSchema);
const teams = await validator.assertResponse(response, TeamListSchema);
```

## Writing Tests

### Page Object Pattern

```typescript
// pages/user/DashboardPage.ts
import { BasePage } from './BasePage';

export class DashboardPage extends BasePage {
  get welcomeMessage() {
    return this.page.locator('[data-testid="welcome"]');
  }

  get statsSection() {
    return this.page.locator('.stats-section');
  }

  async navigateTo() {
    await this.page.goto('/dashboard');
    await this.page.waitForLoadState('networkidle');
  }

  async checkUI() {
    await expect(this.welcomeMessage).toBeVisible();
    await expect(this.statsSection).toBeVisible();
  }
}
```

### Test Structure

```typescript
// tests/user/dashboard.spec.ts
import { test, expect } from '@playwright/test';
import { DashboardPage } from '../../pages/user/DashboardPage';
import { smoke, TAGS } from '../../utils/tags';

test.describe('Dashboard', () => {
  let dashboard: DashboardPage;

  test.beforeEach(async ({ page }) => {
    dashboard = new DashboardPage(page);
    await dashboard.navigateTo();
  });

  test(smoke('should display dashboard'), async ({ page }) => {
    await dashboard.checkUI();
  });

  test('should show user stats @regression', async ({ page }) => {
    await expect(dashboard.statsSection).toContainText('API Calls');
  });
});
```

### Data-Driven Tests

```typescript
import { dataDrivenTest, PAYMENT_TEST_CASES } from '../../utils/dataDriven';

dataDrivenTest('Payment scenarios', PAYMENT_TEST_CASES, async ({ page }, testCase) => {
  await page.fill('#cardNumber', testCase.data.cardNumber);
  await page.click('button[type="submit"]');

  if (testCase.data.expectedResult === 'success') {
    await expect(page.locator('.success')).toBeVisible();
  } else {
    await expect(page.locator('.error')).toContainText(testCase.data.declineReason);
  }
});
```

## Best Practices

### 1. Unique Names for Parallel Tests

```typescript
import { uniqueTeamName, uniqueApiKeyName } from '../utils/testIsolation';

const teamName = uniqueTeamName('My Team'); // My Team_lx1abc_d3f2
```

### 2. Always Clean Up

```typescript
test.afterEach(async () => {
  await cleanup.execute(); // Clean up created resources
});
```

### 3. Use Tags for Filtering

```typescript
test('critical payment flow @smoke @critical @payment', ...);
```

### 4. Validate API Contracts

```typescript
const validator = createContractValidator();
await validator.assertResponse(response, ExpectedSchema);
```

### 5. Log Important Actions

```typescript
logger.step(1, 'Navigating to dashboard');
logger.step(2, 'Creating new team');
```

## CI/CD

### GitHub Actions Workflow

Tests run automatically on:
- Push to `main` branch
- Pull requests to `main`
- Manual trigger

Reports are published to GitHub Pages.

### Environment Variables in CI

Set these secrets in GitHub:
- `TEST_USER_EMAIL`
- `TEST_USER_PASSWORD`
- `TEST_ADMIN_EMAIL`
- `TEST_ADMIN_PASSWORD`

## Troubleshooting

### Common Issues

**Authentication fails:**
```bash
# Clear auth state and re-run setup
rm -rf .auth/
npx playwright test --project=user-setup
```

**Tests are flaky:**
```bash
# Run with retries
npx playwright test --retries=2

# Run with trace
npx playwright test --trace=on
```

**Visual tests fail:**
```bash
# Update baselines
npx playwright test --update-snapshots
```

**Environment issues:**
```bash
# Check environment
echo $TEST_ENV
npx playwright test --project=user-tests --debug
```

### Debug Mode

```bash
# Interactive debugging
npx playwright test --debug

# Record video
npx playwright test --video=on

# Keep browser open
npx playwright test --headed --timeout=0
```

### View Reports

```bash
# Open HTML report
npx playwright show-report

# View specific trace
npx playwright show-trace test-results/trace.zip
```

## Contributing

1. Create feature branch
2. Add tests with appropriate tags
3. Ensure all tests pass
4. Update documentation if needed
5. Submit PR

## License

MIT
