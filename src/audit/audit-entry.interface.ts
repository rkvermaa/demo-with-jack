/**
 * AuditEntry — the data contract for every audit record.
 *
 * All six fields are mandatory for regulated-platform compliance:
 *  - id:           unique identifier for the record (UUID)
 *  - timestamp:    UTC ISO-8601 string of when the event occurred
 *  - actorId:      the user or system identity that triggered the event
 *  - action:       a string describing what happened (e.g. 'USER_LOGIN')
 *  - resourceType: the entity type affected (e.g. 'User', 'Wallet')
 *  - resourceId:   the entity identifier (e.g. a UUID)
 *  - outcome:      whether the event succeeded or failed
 */
export interface AuditEntry {
  id: string;
  timestamp: string; // UTC ISO-8601
  actorId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  outcome: 'success' | 'failure';
}
