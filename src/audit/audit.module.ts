import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLog } from './audit-log.entity';
import { AuditService } from './audit.service';
import { AuditInterceptor } from './audit.interceptor';

/**
 * AuditModule — self-contained NestJS module for audit logging.
 *
 * Provides:
 *  - AuditService:     persists and queries audit records.
 *  - AuditInterceptor: auto-records entries on @Audit()-decorated handlers.
 *
 * Import this module into any feature module that needs audit capabilities.
 * The AppLogger is not provided here — it is wired globally in main.ts.
 */
@Module({
  imports: [TypeOrmModule.forFeature([AuditLog])],
  providers: [AuditService, AuditInterceptor],
  exports: [AuditService, AuditInterceptor],
})
export class AuditModule {}
