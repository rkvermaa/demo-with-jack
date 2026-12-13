import { ExecutionContext, CallHandler } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { of, throwError } from 'rxjs';
import { AuditInterceptor } from './audit.interceptor';
import { AuditService } from './audit.service';
import { Audit, AUDIT_KEY } from './audit.decorator';

/**
 * Tests for AuditInterceptor (AC4).
 *
 * Uses mock ExecutionContext, CallHandler, and AuditService.
 * No live HTTP server or database is required.
 */
describe('AuditInterceptor', () => {
  let interceptor: AuditInterceptor;
  let auditService: jest.Mocked<Pick<AuditService, 'logEvent'>>;
  let reflector: Reflector;

  /**
   * Build a minimal mock ExecutionContext.
   *
   * @param metadata  Value returned by reflector.get(AUDIT_KEY, handler).
   *                  Pass `undefined` to simulate no @Audit() decorator.
   * @param user      Optional request.user object.
   * @param params    Optional route params.
   */
  function makeContext(
    metadata: string | boolean | undefined,
    user?: { sub: string },
    params?: Record<string, string>,
  ): ExecutionContext {
    const handler = jest.fn();

    // Attach metadata directly to the handler function so Reflector can read it.
    if (metadata !== undefined) {
      Reflect.defineMetadata(AUDIT_KEY, metadata, handler);
    }

    const request = {
      method: 'GET',
      path: '/test/resource',
      user: user ?? undefined,
      params: params ?? {},
    };

    return {
      getHandler: () => handler,
      getClass: () => class {},
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;
  }

  /**
   * Build a mock CallHandler that emits a single value.
   */
  function makeSuccessHandler(value: unknown = 'ok'): CallHandler {
    return { handle: () => of(value) };
  }

  /**
   * Build a mock CallHandler that throws an error.
   */
  function makeErrorHandler(error: Error): CallHandler {
    return { handle: () => throwError(() => error) };
  }

  beforeEach(() => {
    auditService = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    reflector = new Reflector();

    interceptor = new AuditInterceptor(
      auditService as unknown as AuditService,
      reflector,
    );
  });

  // ─── AC4: success path ────────────────────────────────────────────────────

  it('calls auditService.logEvent once with outcome "success" on handler success (AC4)', (done) => {
    const ctx = makeContext('USER_ACTION', { sub: 'user-1' });
    const handler = makeSuccessHandler();

    interceptor.intercept(ctx, handler).subscribe({
      next: () => {
        // Allow the tap() to fire (it's synchronous after the value).
        setImmediate(() => {
          expect(auditService.logEvent).toHaveBeenCalledTimes(1);
          const entry = (auditService.logEvent as jest.Mock).mock
            .calls[0][0] as Record<string, unknown>;
          expect(entry['outcome']).toBe('success');
          expect(entry['actorId']).toBe('user-1');
          expect(entry['action']).toBe('USER_ACTION');
          done();
        });
      },
      error: done,
    });
  });

  it('uses "anonymous" as actorId when no user is on the request (AC4)', (done) => {
    const ctx = makeContext('ANON_ACTION'); // no user
    const handler = makeSuccessHandler();

    interceptor.intercept(ctx, handler).subscribe({
      next: () => {
        setImmediate(() => {
          const entry = (auditService.logEvent as jest.Mock).mock
            .calls[0][0] as Record<string, unknown>;
          expect(entry['actorId']).toBe('anonymous');
          done();
        });
      },
      error: done,
    });
  });

  it('derives action from HTTP method + path when metadata is true (AC4)', (done) => {
    const ctx = makeContext(true); // metadata = true (no action string)
    const handler = makeSuccessHandler();

    interceptor.intercept(ctx, handler).subscribe({
      next: () => {
        setImmediate(() => {
          const entry = (auditService.logEvent as jest.Mock).mock
            .calls[0][0] as Record<string, unknown>;
          expect(entry['action']).toBe('GET /test/resource');
          done();
        });
      },
      error: done,
    });
  });

  // ─── AC4: failure path ────────────────────────────────────────────────────

  it('calls auditService.logEvent once with outcome "failure" when handler throws (AC4)', (done) => {
    const ctx = makeContext('FAIL_ACTION', { sub: 'user-2' });
    const error = new Error('something went wrong');
    const handler = makeErrorHandler(error);

    interceptor.intercept(ctx, handler).subscribe({
      next: () => done(new Error('should not emit a value')),
      error: (err: unknown) => {
        expect(err).toBe(error);
        expect(auditService.logEvent).toHaveBeenCalledTimes(1);
        const entry = (auditService.logEvent as jest.Mock).mock
          .calls[0][0] as Record<string, unknown>;
        expect(entry['outcome']).toBe('failure');
        expect(entry['actorId']).toBe('user-2');
        done();
      },
    });
  });

  it('re-throws the original error after recording failure (AC4)', (done) => {
    const ctx = makeContext('FAIL_ACTION');
    const originalError = new Error('original error');
    const handler = makeErrorHandler(originalError);

    interceptor.intercept(ctx, handler).subscribe({
      next: () => done(new Error('should not emit')),
      error: (err: unknown) => {
        expect(err).toBe(originalError);
        done();
      },
    });
  });

  // ─── AC4: no-metadata path ────────────────────────────────────────────────

  it('does NOT call auditService.logEvent when no @Audit() metadata is present (AC4)', (done) => {
    const ctx = makeContext(undefined); // no metadata
    const handler = makeSuccessHandler();

    interceptor.intercept(ctx, handler).subscribe({
      next: () => {
        setImmediate(() => {
          expect(auditService.logEvent).not.toHaveBeenCalled();
          done();
        });
      },
      error: done,
    });
  });

  it('passes the value through unchanged when no @Audit() metadata is present (AC4)', (done) => {
    const ctx = makeContext(undefined);
    const handler = makeSuccessHandler('pass-through-value');

    interceptor.intercept(ctx, handler).subscribe({
      next: (value) => {
        expect(value).toBe('pass-through-value');
        done();
      },
      error: done,
    });
  });

  // ─── Route params ─────────────────────────────────────────────────────────

  it('captures resourceType and resourceId from route params (AC4)', (done) => {
    const ctx = makeContext('GET_USER', { sub: 'admin' }, { id: 'user-99' });
    const handler = makeSuccessHandler();

    interceptor.intercept(ctx, handler).subscribe({
      next: () => {
        setImmediate(() => {
          const entry = (auditService.logEvent as jest.Mock).mock
            .calls[0][0] as Record<string, unknown>;
          expect(entry['resourceType']).toBe('id');
          expect(entry['resourceId']).toBe('user-99');
          done();
        });
      },
      error: done,
    });
  });
});

// ─── @Audit() decorator ───────────────────────────────────────────────────────

describe('Audit decorator', () => {
  it('stores the action string as AUDIT_KEY metadata on the target', () => {
    class TestController {
      @Audit('MY_ACTION')
      myHandler(): void {}
    }

    const proto = TestController.prototype as unknown as Record<string, unknown>;
    const metadata = Reflect.getMetadata(
      AUDIT_KEY,
      proto['myHandler'] as object,
    );
    expect(metadata).toBe('MY_ACTION');
  });

  it('stores true as AUDIT_KEY metadata when no action is provided', () => {
    class TestController {
      @Audit()
      myHandler(): void {}
    }

    const proto = TestController.prototype as unknown as Record<string, unknown>;
    const metadata = Reflect.getMetadata(
      AUDIT_KEY,
      proto['myHandler'] as object,
    );
    expect(metadata).toBe(true);
  });
});
