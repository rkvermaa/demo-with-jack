import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';
import { randomUUID } from 'crypto';
import { Request } from 'express';
import { AuditService } from './audit.service';
import { AUDIT_KEY } from './audit.decorator';
import { JwtPayload } from '../auth/jwt.strategy';

/**
 * AuditInterceptor — automatically records an AuditEntry for every HTTP
 * request that reaches a handler decorated with @Audit().
 *
 * Behaviour:
 *  - If no @Audit() metadata is present on the handler, the interceptor
 *    passes through without recording anything.
 *  - On success: records outcome 'success' after the handler resolves.
 *  - On exception: records outcome 'failure' and re-throws the error.
 *
 * Fields captured:
 *  - actorId:      request.user?.sub ?? 'anonymous'
 *  - action:       metadata value (if a string) or 'HTTP_METHOD /path'
 *  - resourceType: first route-param key, or 'unknown'
 *  - resourceId:   first route-param value, or 'unknown'
 *  - outcome:      'success' | 'failure'
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly auditService: AuditService,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const metadata = this.reflector.get<string | boolean | undefined>(
      AUDIT_KEY,
      context.getHandler(),
    );

    // No @Audit() metadata → pass through without recording.
    if (metadata === undefined || metadata === null) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<Request>();
    const user = request.user as JwtPayload | undefined;

    const actorId: string = user?.sub ?? 'anonymous';

    // Derive action from metadata or HTTP method + path.
    const action: string =
      typeof metadata === 'string'
        ? metadata
        : `${request.method} ${request.path}`;

    // Derive resourceType / resourceId from the first route param.
    const params = request.params as Record<string, string> | undefined;
    const firstParamKey =
      params !== undefined ? Object.keys(params)[0] : undefined;
    const resourceType: string = firstParamKey ?? 'unknown';
    const resourceId: string =
      firstParamKey !== undefined && params !== undefined
        ? (params[firstParamKey] ?? 'unknown')
        : 'unknown';

    const timestamp = new Date().toISOString();
    const id = randomUUID();

    return next.handle().pipe(
      tap(() => {
        void this.auditService.logEvent({
          id,
          timestamp,
          actorId,
          action,
          resourceType,
          resourceId,
          outcome: 'success',
        });
      }),
      catchError((err: unknown) => {
        void this.auditService.logEvent({
          id: randomUUID(),
          timestamp: new Date().toISOString(),
          actorId,
          action,
          resourceType,
          resourceId,
          outcome: 'failure',
        });
        return throwError(() => err as Error);
      }),
    );
  }
}
