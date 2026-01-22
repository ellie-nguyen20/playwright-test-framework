/**
 * Logging System for Testing Framework
 * Provides structured logging with levels, timestamps, and file output
 */
import { writeFileSync, appendFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';

/**
 * Log levels
 */
export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
  FATAL = 4,
}

/**
 * Log entry interface
 */
export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  levelName: string;
  message: string;
  context?: Record<string, any>;
  testName?: string;
  duration?: number;
}

/**
 * Logger configuration
 */
export interface LoggerConfig {
  level: LogLevel;
  enableConsole: boolean;
  enableFile: boolean;
  logDir: string;
  logFileName: string;
  includeTimestamp: boolean;
  maskSensitiveData: boolean;
}

/**
 * Default logger configuration
 */
const defaultConfig: LoggerConfig = {
  level: LogLevel.INFO,
  enableConsole: true,
  enableFile: true,
  logDir: 'logs',
  logFileName: 'test-run.log',
  includeTimestamp: true,
  maskSensitiveData: true,
};

/**
 * Sensitive data patterns to mask
 */
const SENSITIVE_PATTERNS = [
  /password["']?\s*[:=]\s*["']?([^"'\s,}]+)/gi,
  /token["']?\s*[:=]\s*["']?([^"'\s,}]+)/gi,
  /api[_-]?key["']?\s*[:=]\s*["']?([^"'\s,}]+)/gi,
  /secret["']?\s*[:=]\s*["']?([^"'\s,}]+)/gi,
  /authorization["']?\s*[:=]\s*["']?([^"'\s,}]+)/gi,
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, // emails
  /\b\d{13,19}\b/g, // credit card numbers
];

/**
 * Logger class
 */
export class Logger {
  private config: LoggerConfig;
  private logFilePath: string;
  private testName: string = '';
  private startTime: number = 0;

  constructor(config: Partial<LoggerConfig> = {}) {
    this.config = { ...defaultConfig, ...config };
    this.logFilePath = join(process.cwd(), this.config.logDir, this.config.logFileName);
    this.ensureLogDir();
  }

  /**
   * Ensure log directory exists
   */
  private ensureLogDir(): void {
    const logDir = join(process.cwd(), this.config.logDir);
    if (!existsSync(logDir)) {
      mkdirSync(logDir, { recursive: true });
    }
  }

  /**
   * Get current timestamp
   */
  private getTimestamp(): string {
    return new Date().toISOString();
  }

  /**
   * Get level name
   */
  private getLevelName(level: LogLevel): string {
    return LogLevel[level];
  }

  /**
   * Mask sensitive data in message
   */
  private maskSensitive(message: string): string {
    if (!this.config.maskSensitiveData) {
      return message;
    }

    let masked = message;
    for (const pattern of SENSITIVE_PATTERNS) {
      masked = masked.replace(pattern, (match) => {
        if (match.length <= 4) return '****';
        return match.substring(0, 4) + '*'.repeat(match.length - 4);
      });
    }
    return masked;
  }

  /**
   * Format log entry
   */
  private formatEntry(entry: LogEntry): string {
    const parts: string[] = [];

    if (this.config.includeTimestamp) {
      parts.push(`[${entry.timestamp}]`);
    }

    parts.push(`[${entry.levelName}]`);

    if (entry.testName) {
      parts.push(`[${entry.testName}]`);
    }

    parts.push(entry.message);

    if (entry.context && Object.keys(entry.context).length > 0) {
      parts.push(`| ${JSON.stringify(entry.context)}`);
    }

    if (entry.duration !== undefined) {
      parts.push(`(${entry.duration}ms)`);
    }

    return parts.join(' ');
  }

  /**
   * Write log entry
   */
  private write(level: LogLevel, message: string, context?: Record<string, any>): void {
    if (level < this.config.level) {
      return;
    }

    const entry: LogEntry = {
      timestamp: this.getTimestamp(),
      level,
      levelName: this.getLevelName(level),
      message: this.maskSensitive(message),
      context: context ? JSON.parse(this.maskSensitive(JSON.stringify(context))) : undefined,
      testName: this.testName,
      duration: this.startTime ? Date.now() - this.startTime : undefined,
    };

    const formattedMessage = this.formatEntry(entry);

    // Console output with colors
    if (this.config.enableConsole) {
      this.consoleOutput(level, formattedMessage);
    }

    // File output
    if (this.config.enableFile) {
      this.fileOutput(formattedMessage);
    }
  }

  /**
   * Console output with colors
   */
  private consoleOutput(level: LogLevel, message: string): void {
    const colors = {
      [LogLevel.DEBUG]: '\x1b[36m', // Cyan
      [LogLevel.INFO]: '\x1b[32m', // Green
      [LogLevel.WARN]: '\x1b[33m', // Yellow
      [LogLevel.ERROR]: '\x1b[31m', // Red
      [LogLevel.FATAL]: '\x1b[35m', // Magenta
    };
    const reset = '\x1b[0m';

    console.log(`${colors[level]}${message}${reset}`);
  }

  /**
   * File output
   */
  private fileOutput(message: string): void {
    try {
      appendFileSync(this.logFilePath, message + '\n');
    } catch (error) {
      console.error('Failed to write to log file:', error);
    }
  }

  /**
   * Set current test name
   */
  setTestName(name: string): void {
    this.testName = name;
  }

  /**
   * Start timer for duration tracking
   */
  startTimer(): void {
    this.startTime = Date.now();
  }

  /**
   * Reset timer
   */
  resetTimer(): void {
    this.startTime = 0;
  }

  /**
   * Log debug message
   */
  debug(message: string, context?: Record<string, any>): void {
    this.write(LogLevel.DEBUG, message, context);
  }

  /**
   * Log info message
   */
  info(message: string, context?: Record<string, any>): void {
    this.write(LogLevel.INFO, message, context);
  }

  /**
   * Log warning message
   */
  warn(message: string, context?: Record<string, any>): void {
    this.write(LogLevel.WARN, message, context);
  }

  /**
   * Log error message
   */
  error(message: string, context?: Record<string, any>): void {
    this.write(LogLevel.ERROR, message, context);
  }

  /**
   * Log fatal message
   */
  fatal(message: string, context?: Record<string, any>): void {
    this.write(LogLevel.FATAL, message, context);
  }

  /**
   * Log step in test
   */
  step(stepNumber: number, description: string): void {
    this.info(`Step ${stepNumber}: ${description}`);
  }

  /**
   * Log test start
   */
  testStart(testName: string): void {
    this.setTestName(testName);
    this.startTimer();
    this.info(`▶ Test started: ${testName}`);
  }

  /**
   * Log test end
   */
  testEnd(testName: string, status: 'passed' | 'failed' | 'skipped'): void {
    const emoji = status === 'passed' ? '✓' : status === 'failed' ? '✗' : '⊘';
    this.info(`${emoji} Test ${status}: ${testName}`);
    this.resetTimer();
    this.setTestName('');
  }

  /**
   * Log API request
   */
  apiRequest(method: string, url: string, body?: any): void {
    this.debug(`API Request: ${method} ${url}`, body ? { body } : undefined);
  }

  /**
   * Log API response
   */
  apiResponse(status: number, url: string, body?: any): void {
    const level = status >= 400 ? LogLevel.ERROR : LogLevel.DEBUG;
    this.write(level, `API Response: ${status} ${url}`, body ? { body } : undefined);
  }

  /**
   * Log page navigation
   */
  navigation(url: string): void {
    this.debug(`Navigating to: ${url}`);
  }

  /**
   * Log user action
   */
  action(action: string, target?: string): void {
    this.debug(`Action: ${action}${target ? ` on ${target}` : ''}`);
  }

  /**
   * Log assertion
   */
  assertion(description: string, passed: boolean): void {
    if (passed) {
      this.debug(`✓ Assertion passed: ${description}`);
    } else {
      this.error(`✗ Assertion failed: ${description}`);
    }
  }

  /**
   * Log screenshot taken
   */
  screenshot(name: string, path: string): void {
    this.debug(`Screenshot saved: ${name}`, { path });
  }

  /**
   * Create child logger with prefix
   */
  child(prefix: string): Logger {
    const childLogger = new Logger(this.config);
    childLogger.setTestName(`${this.testName}:${prefix}`);
    return childLogger;
  }

  /**
   * Clear log file
   */
  clearLogFile(): void {
    if (this.config.enableFile) {
      writeFileSync(this.logFilePath, '');
    }
  }

  /**
   * Get log file path
   */
  getLogFilePath(): string {
    return this.logFilePath;
  }
}

/**
 * Default logger instance
 */
export const logger = new Logger();

/**
 * Create logger for specific test file
 */
export function createTestLogger(testFileName: string): Logger {
  const timestamp = new Date().toISOString().split('T')[0];
  return new Logger({
    logFileName: `${testFileName}-${timestamp}.log`,
  });
}
