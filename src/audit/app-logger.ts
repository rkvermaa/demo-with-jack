import { LoggerService } from '@nestjs/common';

/**
 * Sensitive field names that must never appear in logs or the audit trail.
 * Values for these keys are replaced with '[REDACTED]'.
 */
export const SENSITIVE_FIELDS = new Set([
  'password',
  'token',
  'secret',
  'cardNumber',
]);

/**
 * Log level ordering — lower index = higher severity.
 * A message is emitted only when its level index is ≤ the active level index.
 */
const LEVEL_ORDER: Record<string, number> = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3,
};

/**
 * Recursively redact sensitive fields in an object or value.
 *
 * - Strings are returned as-is (they have no field names to redact).
 * - Arrays are recursively processed.
 * - Plain objects have each key checked; sensitive keys get '[REDACTED]'.
 * - Primitives other than objects/arrays are returned unchanged.
 *
 * The original object is never mutated; a new object/array is returned.
 */
export function redactSensitiveFields<T>(value: T): T {
  if (value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveFields(item)) as unknown as T;
  }

  if (typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_FIELDS.has(k)) {
        result[k] = '[REDACTED]';
      } else {
        result[k] = redactSensitiveFields(v);
      }
    }
    return result as unknown as T;
  }

  return value;
}

/**
 * AppLogger — a structured JSON logger that implements NestJS's LoggerService.
 *
 * Every log line is emitted to process.stdout as a single JSON object with:
 *   { level, timestamp, context, message }
 *
 * The active minimum severity level is read from process.env.LOG_LEVEL
 * (default: 'info'). Supported levels: error, warn, info, debug.
 *
 * Sensitive fields (password, token, secret, cardNumber) are automatically
 * redacted in the message/metadata before output.
 *
 * This class has zero runtime dependencies beyond @nestjs/common and Node's
 * built-in process.stdout.
 */
export class AppLogger implements LoggerService {
  private readonly activeLevel: number;

  constructor() {
    const envLevel = (process.env['LOG_LEVEL'] ?? 'info').toLowerCase();
    this.activeLevel = LEVEL_ORDER[envLevel] ?? LEVEL_ORDER['info'];
  }

  /** Emit a log line at the given level if it meets the active threshold. */
  private emit(
    level: string,
    message: unknown,
    context?: string,
  ): void {
    const levelIndex = LEVEL_ORDER[level] ?? LEVEL_ORDER['info'];
    if (levelIndex > this.activeLevel) {
      return;
    }

    const safeMessage = redactSensitiveFields(message);

    const line: Record<string, unknown> = {
      level,
      timestamp: new Date().toISOString(),
      context: context ?? '',
      message: safeMessage,
    };

    process.stdout.write(JSON.stringify(line) + '\n');
  }

  /**
   * NestJS calls log() for 'info'-level messages.
   * The second argument may be a context string or additional metadata.
   */
  log(message: unknown, context?: string): void {
    this.emit('info', message, context);
  }

  error(message: unknown, trace?: string, context?: string): void {
    // When NestJS passes a stack trace it comes as the second argument.
    // We include it in the message object so it is captured in the JSON line.
    const payload =
      trace !== undefined
        ? { message, trace }
        : message;
    this.emit('error', payload, context);
  }

  warn(message: unknown, context?: string): void {
    this.emit('warn', message, context);
  }

  debug(message: unknown, context?: string): void {
    this.emit('debug', message, context);
  }

  /** verbose() maps to debug in this implementation. */
  verbose(message: unknown, context?: string): void {
    this.emit('debug', message, context);
  }
}
