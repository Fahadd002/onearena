import { Logger } from '@nestjs/common';
import fs from 'fs';
import path from 'path';

const logger = new Logger();

// Error logs are written here (in addition to the console).
const LOG_DIR = path.resolve(process.cwd(), 'logs');
const ERROR_LOG_FILE = path.join(LOG_DIR, 'error.log');

/** Normalize any thrown value into a stack string when possible. */
function toStack(error: unknown): string | undefined {
  if (error instanceof Error) return error.stack;
  if (typeof error === 'string') return error;
  return undefined;
}

function writeToFile(message: string, stack: string | undefined, context?: string) {
  try {
    if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR, { recursive: true });
    const line = `[${new Date().toISOString()}] [${context ?? 'App'}] ${message}${
      stack ? `\n${stack}` : ''
    }\n`;
    fs.appendFileSync(ERROR_LOG_FILE, line);
  } catch {
    // Never let file logging failures crash the app.
  }
}

/**
 * Shared application logger. Use it to write error logs anywhere.
 *
 * Errors go to both the console and `logs/error.log`.
 *
 * Usage:
 *   logger.error('Something failed', error, 'MyContext');
 */
export default {
  error(message: string, error?: unknown, context?: string) {
    const stack = toStack(error);
    logger.error(message, stack, context);
    writeToFile(message, stack, context);
  },
};