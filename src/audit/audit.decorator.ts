import { SetMetadata } from '@nestjs/common';

/**
 * Metadata key used by AuditInterceptor to detect decorated handlers.
 */
export const AUDIT_KEY = 'audit';

/**
 * @Audit(action?) decorator — marks an HTTP handler for automatic audit logging.
 *
 * When applied, AuditInterceptor will record an AuditEntry on every request
 * to the decorated handler, capturing actor, action, resource, and outcome
 * (success vs. exception) without any manual calls in the handler body.
 *
 * @param action  Optional action label (e.g. 'USER_LOGIN'). If omitted, the
 *                interceptor derives the action from the HTTP method + path.
 *
 * Usage:
 *   @Audit('USER_LOGIN')
 *   @Post('/auth/login')
 *   login(@Body() dto: LoginDto) { ... }
 */
export const Audit = (action?: string): MethodDecorator & ClassDecorator =>
  SetMetadata(AUDIT_KEY, action ?? true);
