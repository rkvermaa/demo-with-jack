import { AppLogger, redactSensitiveFields } from './app-logger';

/**
 * Tests for AppLogger (AC5, AC6, AC7).
 *
 * Stdout is captured by spying on process.stdout.write so that the JSON
 * lines can be parsed and asserted without polluting the test runner output.
 */
describe('AppLogger', () => {
  let stdoutSpy: jest.SpyInstance;
  let capturedLines: string[];

  /**
   * Capture a single JSON line written to stdout.
   * process.stdout.write may be called with a Buffer or string.
   */
  function captureStdout(): void {
    capturedLines = [];
    stdoutSpy = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation((chunk: unknown) => {
        const str =
          chunk instanceof Buffer
            ? chunk.toString('utf8')
            : typeof chunk === 'string'
              ? chunk
              : String(chunk);
        // Each call is one JSON line (possibly with trailing \n).
        str
          .split('\n')
          .filter((l) => l.trim().length > 0)
          .forEach((l) => capturedLines.push(l));
        return true;
      });
  }

  afterEach(() => {
    jest.restoreAllMocks();
    delete process.env['LOG_LEVEL'];
  });

  // ─── AC5: JSON output fields ───────────────────────────────────────────────

  describe('AC5 — structured JSON output', () => {
    it('emits a JSON line with level, timestamp, context, and message for log()', () => {
      captureStdout();
      process.env['LOG_LEVEL'] = 'debug';
      const logger = new AppLogger();
      logger.log('hello world', 'TestContext');

      expect(capturedLines).toHaveLength(1);
      const parsed = JSON.parse(capturedLines[0]) as Record<string, unknown>;
      expect(parsed).toHaveProperty('level', 'info');
      expect(parsed).toHaveProperty('context', 'TestContext');
      expect(parsed).toHaveProperty('message', 'hello world');
      expect(typeof parsed['timestamp']).toBe('string');
      // Timestamp must be a valid ISO-8601 date string.
      expect(() => new Date(parsed['timestamp'] as string)).not.toThrow();
    });

    it('emits a JSON line for warn()', () => {
      captureStdout();
      process.env['LOG_LEVEL'] = 'debug';
      const logger = new AppLogger();
      logger.warn('a warning', 'WarnCtx');

      expect(capturedLines).toHaveLength(1);
      const parsed = JSON.parse(capturedLines[0]) as Record<string, unknown>;
      expect(parsed['level']).toBe('warn');
      expect(parsed['message']).toBe('a warning');
      expect(parsed['context']).toBe('WarnCtx');
    });

    it('emits a JSON line for error()', () => {
      captureStdout();
      process.env['LOG_LEVEL'] = 'debug';
      const logger = new AppLogger();
      logger.error('an error', undefined, 'ErrCtx');

      expect(capturedLines).toHaveLength(1);
      const parsed = JSON.parse(capturedLines[0]) as Record<string, unknown>;
      expect(parsed['level']).toBe('error');
      expect(parsed['context']).toBe('ErrCtx');
    });

    it('emits a JSON line for debug()', () => {
      captureStdout();
      process.env['LOG_LEVEL'] = 'debug';
      const logger = new AppLogger();
      logger.debug('debug msg', 'DbgCtx');

      expect(capturedLines).toHaveLength(1);
      const parsed = JSON.parse(capturedLines[0]) as Record<string, unknown>;
      expect(parsed['level']).toBe('debug');
      expect(parsed['message']).toBe('debug msg');
    });

    it('emits a JSON line for verbose() (maps to debug level)', () => {
      captureStdout();
      process.env['LOG_LEVEL'] = 'debug';
      const logger = new AppLogger();
      logger.verbose('verbose msg', 'VerbCtx');

      expect(capturedLines).toHaveLength(1);
      const parsed = JSON.parse(capturedLines[0]) as Record<string, unknown>;
      expect(parsed['level']).toBe('debug');
      expect(parsed['message']).toBe('verbose msg');
      expect(parsed['context']).toBe('VerbCtx');
    });
  });

  // ─── AC6: LOG_LEVEL filtering ──────────────────────────────────────────────

  describe('AC6 — LOG_LEVEL filtering', () => {
    it('with LOG_LEVEL=warn, only warn and error lines appear', () => {
      captureStdout();
      process.env['LOG_LEVEL'] = 'warn';
      const logger = new AppLogger();

      logger.error('err msg', undefined, 'Ctx');
      logger.warn('warn msg', 'Ctx');
      logger.log('info msg', 'Ctx');   // should be suppressed
      logger.debug('debug msg', 'Ctx'); // should be suppressed

      expect(capturedLines).toHaveLength(2);
      const levels = capturedLines.map(
        (l) => (JSON.parse(l) as Record<string, unknown>)['level'],
      );
      expect(levels).toContain('error');
      expect(levels).toContain('warn');
      expect(levels).not.toContain('info');
      expect(levels).not.toContain('debug');
    });

    it('with LOG_LEVEL=debug, all four levels appear', () => {
      captureStdout();
      process.env['LOG_LEVEL'] = 'debug';
      const logger = new AppLogger();

      logger.error('err', undefined, 'Ctx');
      logger.warn('warn', 'Ctx');
      logger.log('info', 'Ctx');
      logger.debug('debug', 'Ctx');

      expect(capturedLines).toHaveLength(4);
      const levels = capturedLines.map(
        (l) => (JSON.parse(l) as Record<string, unknown>)['level'],
      );
      expect(levels).toContain('error');
      expect(levels).toContain('warn');
      expect(levels).toContain('info');
      expect(levels).toContain('debug');
    });

    it('defaults to info level when LOG_LEVEL is not set', () => {
      captureStdout();
      delete process.env['LOG_LEVEL'];
      const logger = new AppLogger();

      logger.error('err', undefined, 'Ctx');
      logger.warn('warn', 'Ctx');
      logger.log('info', 'Ctx');
      logger.debug('debug', 'Ctx'); // should be suppressed

      expect(capturedLines).toHaveLength(3);
      const levels = capturedLines.map(
        (l) => (JSON.parse(l) as Record<string, unknown>)['level'],
      );
      expect(levels).not.toContain('debug');
    });

    it('with LOG_LEVEL=error, only error lines appear', () => {
      captureStdout();
      process.env['LOG_LEVEL'] = 'error';
      const logger = new AppLogger();

      logger.error('err', undefined, 'Ctx');
      logger.warn('warn', 'Ctx');
      logger.log('info', 'Ctx');
      logger.debug('debug', 'Ctx');

      expect(capturedLines).toHaveLength(1);
      const parsed = JSON.parse(capturedLines[0]) as Record<string, unknown>;
      expect(parsed['level']).toBe('error');
    });
  });

  // ─── AC7: Sensitive field redaction ───────────────────────────────────────

  describe('AC7 — sensitive field redaction', () => {
    it('redacts password in log output', () => {
      captureStdout();
      process.env['LOG_LEVEL'] = 'debug';
      const logger = new AppLogger();
      logger.log({ password: 'super-secret-123' }, 'Ctx');

      expect(capturedLines).toHaveLength(1);
      const raw = capturedLines[0];
      expect(raw).toContain('[REDACTED]');
      expect(raw).not.toContain('super-secret-123');
    });

    it('redacts token in log output', () => {
      captureStdout();
      process.env['LOG_LEVEL'] = 'debug';
      const logger = new AppLogger();
      logger.log({ token: 'eyJhbGciOiJIUzI1NiJ9.payload.sig' }, 'Ctx');

      const raw = capturedLines[0];
      expect(raw).toContain('[REDACTED]');
      expect(raw).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    });

    it('redacts secret in log output', () => {
      captureStdout();
      process.env['LOG_LEVEL'] = 'debug';
      const logger = new AppLogger();
      logger.log({ secret: 'my-api-secret' }, 'Ctx');

      const raw = capturedLines[0];
      expect(raw).toContain('[REDACTED]');
      expect(raw).not.toContain('my-api-secret');
    });

    it('redacts cardNumber in log output', () => {
      captureStdout();
      process.env['LOG_LEVEL'] = 'debug';
      const logger = new AppLogger();
      logger.log({ cardNumber: '4111111111111111' }, 'Ctx');

      const raw = capturedLines[0];
      expect(raw).toContain('[REDACTED]');
      expect(raw).not.toContain('4111111111111111');
    });

    it('redacts all four sensitive fields simultaneously', () => {
      captureStdout();
      process.env['LOG_LEVEL'] = 'debug';
      const logger = new AppLogger();
      logger.log(
        {
          password: 'pw',
          token: 'tok',
          secret: 'sec',
          cardNumber: 'cn',
          safeField: 'visible',
        },
        'Ctx',
      );

      const raw = capturedLines[0];
      expect(raw).not.toContain('"pw"');
      expect(raw).not.toContain('"tok"');
      expect(raw).not.toContain('"sec"');
      expect(raw).not.toContain('"cn"');
      // Non-sensitive field must still appear.
      expect(raw).toContain('visible');
    });

    it('redacts nested sensitive fields', () => {
      captureStdout();
      process.env['LOG_LEVEL'] = 'debug';
      const logger = new AppLogger();
      logger.log({ user: { password: 'nested-pw', name: 'Alice' } }, 'Ctx');

      const raw = capturedLines[0];
      expect(raw).not.toContain('nested-pw');
      expect(raw).toContain('[REDACTED]');
      expect(raw).toContain('Alice');
    });
  });

  // ─── redactSensitiveFields helper ─────────────────────────────────────────

  describe('redactSensitiveFields helper', () => {
    it('returns primitives unchanged', () => {
      expect(redactSensitiveFields('hello')).toBe('hello');
      expect(redactSensitiveFields(42)).toBe(42);
      expect(redactSensitiveFields(null)).toBeNull();
      expect(redactSensitiveFields(undefined)).toBeUndefined();
    });

    it('redacts top-level sensitive keys', () => {
      const result = redactSensitiveFields({
        password: 'pw',
        token: 'tok',
        secret: 'sec',
        cardNumber: 'cn',
        name: 'Alice',
      });
      expect(result).toEqual({
        password: '[REDACTED]',
        token: '[REDACTED]',
        secret: '[REDACTED]',
        cardNumber: '[REDACTED]',
        name: 'Alice',
      });
    });

    it('does not mutate the original object', () => {
      const original = { password: 'pw', name: 'Alice' };
      redactSensitiveFields(original);
      expect(original.password).toBe('pw');
    });

    it('handles arrays', () => {
      const result = redactSensitiveFields([
        { password: 'pw' },
        { name: 'Bob' },
      ]);
      expect(result[0]).toEqual({ password: '[REDACTED]' });
      expect(result[1]).toEqual({ name: 'Bob' });
    });
  });
});
