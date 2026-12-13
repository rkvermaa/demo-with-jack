import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, FindOptionsWhere, MoreThanOrEqual, LessThanOrEqual } from 'typeorm';
import { randomUUID } from 'crypto';
import { AuditEntry } from './audit-entry.interface';
import { AuditLog } from './audit-log.entity';
import { AuditQueryFilter, AuditQueryResult } from './audit-query.interface';
import { redactSensitiveFields } from './app-logger';

/**
 * AuditService — persists and queries audit records.
 *
 * logEvent():   redacts sensitive fields, then saves a new AuditLog row.
 * queryEvents(): returns a paginated, filtered list of AuditLog rows.
 */
@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLog)
    private readonly repo: Repository<AuditLog>,
  ) {}

  /**
   * Persist an audit record.
   *
   * Sensitive fields are redacted before the record is written to the
   * database so that credentials never appear in the audit trail.
   */
  async logEvent(entry: AuditEntry): Promise<void> {
    const safe = redactSensitiveFields(entry) as AuditEntry;

    const record = this.repo.create({
      id: safe.id ?? randomUUID(),
      timestamp: new Date(safe.timestamp),
      actorId: safe.actorId,
      action: safe.action,
      resourceType: safe.resourceType,
      resourceId: safe.resourceId,
      outcome: safe.outcome,
    });

    await this.repo.save(record);
  }

  /**
   * Query audit records with optional filters and pagination.
   *
   * Filters:
   *  - actorId, action, resourceType: exact-match string filters
   *  - from / to: inclusive timestamp range
   *
   * Pagination:
   *  - page:     1-based page index (default 1)
   *  - pageSize: records per page (default 20)
   */
  async queryEvents(filter: AuditQueryFilter = {}): Promise<AuditQueryResult> {
    const page = filter.page ?? 1;
    const pageSize = filter.pageSize ?? 20;
    const skip = (page - 1) * pageSize;

    const where: FindOptionsWhere<AuditLog> = {};

    if (filter.actorId !== undefined) {
      where.actorId = filter.actorId;
    }
    if (filter.action !== undefined) {
      where.action = filter.action;
    }
    if (filter.resourceType !== undefined) {
      where.resourceType = filter.resourceType;
    }

    // Timestamp range
    if (filter.from !== undefined && filter.to !== undefined) {
      where.timestamp = Between(filter.from, filter.to);
    } else if (filter.from !== undefined) {
      where.timestamp = MoreThanOrEqual(filter.from);
    } else if (filter.to !== undefined) {
      where.timestamp = LessThanOrEqual(filter.to);
    }

    const [data, total] = await this.repo.findAndCount({
      where,
      skip,
      take: pageSize,
      order: { timestamp: 'DESC' },
    });

    return { data, total, page, pageSize };
  }
}
