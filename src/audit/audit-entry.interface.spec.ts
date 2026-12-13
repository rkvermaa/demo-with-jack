import { AuditEntry } from './audit-entry.interface';

/**
 * Tests for AuditEntry interface shape (AC3).
 *
 * TypeScript compilation enforces the type contract at build time.
 * The runtime assertions below confirm that the six mandatory field names
 * are present on a fully-typed literal and that `outcome` is constrained
 * to 'success' | 'failure'.
 */
describe('AuditEntry interface', () => {
  const entry: AuditEntry = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    timestamp: '2024-01-15T12:00:00.000Z',
    actorId: 'user-123',
    action: 'USER_LOGIN',
    resourceType: 'User',
    resourceId: 'user-123',
    outcome: 'success',
  };

  it('has an id field of type string', () => {
    expect(typeof entry.id).toBe('string');
    expect(entry.id).toBe('550e8400-e29b-41d4-a716-446655440000');
  });

  it('has a timestamp field of type string', () => {
    expect(typeof entry.timestamp).toBe('string');
    expect(entry.timestamp).toBe('2024-01-15T12:00:00.000Z');
  });

  it('has an actorId field of type string', () => {
    expect(typeof entry.actorId).toBe('string');
    expect(entry.actorId).toBe('user-123');
  });

  it('has an action field of type string', () => {
    expect(typeof entry.action).toBe('string');
    expect(entry.action).toBe('USER_LOGIN');
  });

  it('has a resourceType field of type string', () => {
    expect(typeof entry.resourceType).toBe('string');
    expect(entry.resourceType).toBe('User');
  });

  it('has a resourceId field of type string', () => {
    expect(typeof entry.resourceId).toBe('string');
    expect(entry.resourceId).toBe('user-123');
  });

  it('has an outcome field constrained to "success" | "failure"', () => {
    expect(entry.outcome).toBe('success');

    const failureEntry: AuditEntry = { ...entry, outcome: 'failure' };
    expect(failureEntry.outcome).toBe('failure');
  });

  it('contains all six mandatory fields', () => {
    const mandatoryFields: (keyof AuditEntry)[] = [
      'id',
      'timestamp',
      'actorId',
      'action',
      'resourceType',
      'resourceId',
      'outcome',
    ];
    for (const field of mandatoryFields) {
      expect(Object.prototype.hasOwnProperty.call(entry, field)).toBe(true);
    }
  });

  it('satisfies the AuditEntry type (compile-time check via satisfies)', () => {
    // The `satisfies` operator is a compile-time check; if the object does not
    // match AuditEntry, TypeScript will error during `npm run build` / ts-jest.
    const checked = {
      id: 'abc',
      timestamp: '2024-01-01T00:00:00.000Z',
      actorId: 'sys',
      action: 'BOOT',
      resourceType: 'System',
      resourceId: 'sys-1',
      outcome: 'success' as const,
    } satisfies AuditEntry;

    expect(checked.outcome).toBe('success');
  });
});
