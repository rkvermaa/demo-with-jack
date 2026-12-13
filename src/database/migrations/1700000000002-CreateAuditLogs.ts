import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * CreateAuditLogs — adds the `audit_logs` table.
 *
 * up:   creates the table with id, timestamp, actor_id, action,
 *       resource_type, resource_id, outcome columns.
 * down: drops the table (full rollback).
 *
 * Uses gen_random_uuid() (available in PostgreSQL ≥ 13) for UUID generation.
 */
export class CreateAuditLogs1700000000002 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "audit_logs" (
        "id"            UUID          NOT NULL DEFAULT gen_random_uuid(),
        "timestamp"     TIMESTAMPTZ   NOT NULL,
        "actor_id"      VARCHAR       NOT NULL,
        "action"        VARCHAR       NOT NULL,
        "resource_type" VARCHAR       NOT NULL,
        "resource_id"   VARCHAR       NOT NULL,
        "outcome"       VARCHAR       NOT NULL,
        CONSTRAINT "PK_audit_logs_id" PRIMARY KEY ("id")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "audit_logs"`);
  }
}
