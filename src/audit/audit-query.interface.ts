import { AuditLog } from './audit-log.entity';

/**
 * AuditQueryFilter — input to AuditService.queryEvents().
 *
 * All fields are optional; omitted fields are not applied as filters.
 * `from` and `to` define an inclusive timestamp range.
 * `page` and `pageSize` control pagination (1-based page index).
 */
export interface AuditQueryFilter {
  actorId?: string;
  action?: string;
  resourceType?: string;
  from?: Date;
  to?: Date;
  page?: number;
  pageSize?: number;
}

/**
 * AuditQueryResult — the paginated response from AuditService.queryEvents().
 */
export interface AuditQueryResult {
  data: AuditLog[];
  total: number;
  page: number;
  pageSize: number;
}
