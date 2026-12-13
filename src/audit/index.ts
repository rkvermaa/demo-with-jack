/**
 * Public surface of the audit/logging module.
 *
 * Import from here rather than from individual files to keep consumers
 * decoupled from the internal file layout.
 */
export { AuditModule } from './audit.module';
export { AuditService } from './audit.service';
export { AuditInterceptor } from './audit.interceptor';
export { Audit, AUDIT_KEY } from './audit.decorator';
export { AuditEntry } from './audit-entry.interface';
export { AuditLog } from './audit-log.entity';
export { AppLogger, redactSensitiveFields, SENSITIVE_FIELDS } from './app-logger';
export { AuditQueryFilter, AuditQueryResult } from './audit-query.interface';
