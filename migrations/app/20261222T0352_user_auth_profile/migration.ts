#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/713cb978eebe4731e92be08bf34a5bdfbcc037f47ce3b94fc9d1b1d024fac450/contract';
import endContract from '../../snapshots/713cb978eebe4731e92be08bf34a5bdfbcc037f47ce3b94fc9d1b1d024fac450/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/ba5a15ccbdc3f383cc6a25b487c7c0f8cdddb486655b5c26c5fc01db6bc5d01b/contract';
import startContract from '../../snapshots/ba5a15ccbdc3f383cc6a25b487c7c0f8cdddb486655b5c26c5fc01db6bc5d01b/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'sessions',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('expires_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('token_hash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'profiles',
        column: col('game_preferences', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'sessions',
        constraint: 'sessions_token_hash_key',
        columns: ['token_hash'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'sessions',
        index: 'sessions_expires_at_idx_35365ada',
        columns: ['expires_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'sessions',
        index: 'sessions_user_id_expires_at_idx_d5534b1f',
        columns: ['user_id', 'expires_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'sessions',
        index: 'sessions_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'users',
        index: 'users_email_lower_key_f84d49fd',
        expression: sql`lower(email)`,
        extras: { unique: true },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'sessions',
        foreignKey: {
          name: 'sessions_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
