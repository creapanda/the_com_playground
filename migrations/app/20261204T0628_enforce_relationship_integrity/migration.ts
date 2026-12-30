#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/0647f58d3e62eee67ef801f0a0f33264e49703f2487eccf990a76a98a9101417/contract';
import endContract from '../../snapshots/0647f58d3e62eee67ef801f0a0f33264e49703f2487eccf990a76a98a9101417/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/d132fffbcf3c1f39dda7575926bcb8941803ff69efd1a7a78200537107a13166/contract';
import startContract from '../../snapshots/d132fffbcf3c1f39dda7575926bcb8941803ff69efd1a7a78200537107a13166/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, sql } from '@prisma/orm-postgres/migration';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';

const migrationDb = postgres({ contract: contractFromJson<End>(endContract) });
const requests = migrationDb.sql.public.commission_requests;

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropConstraint({
        schema: 'public',
        table: 'commission_requests',
        constraint: 'commission_requests_service_id_fkey',
        kind: 'foreignKey',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'commission_requests',
        index: 'commission_requests_service_id_idx_cd05e196',
      }),
      this.addColumn({
        schema: 'public',
        table: 'commission_requests',
        column: col('service_profile_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
      }),
      // Derive the profile from the selected service. The new foreign keys
      // then reject legacy requests whose selected service belongs to another artist.
      this.dataTransform(migrationDb.contract, 'backfill-commission-service-profile', {
        check: () => requests.select('id').where((row, fns) => fns.and(
          fns.ne(row.service_id, null),
          fns.eq(row.service_profile_id, null),
        )).limit(1),
        run: () => migrationDb.raw.sql`
          UPDATE public.commission_requests AS request
          SET service_profile_id = service.profile_id
          FROM public.commission_services AS service
          WHERE request.service_id = service.id
            AND request.service_profile_id IS NULL
        `.affectedCount().build(),
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'commission_requests',
        constraint: 'commission_requests_complete_service_reference_bf9aa222',
        expression: sql`(service_id IS NULL) = (service_profile_id IS NULL)`,
      }),
      this.addUnique({
        schema: 'public',
        table: 'commission_services',
        constraint: 'commission_services_id_profile_id_key',
        columns: ['id', 'profile_id'],
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'conversations',
        constraint: 'conversations_distinct_users_dafa70ea',
        expression: sql`user1_id <> user2_id`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'friendships',
        constraint: 'friendships_distinct_users_9c98cb4f',
        expression: sql`requester_id <> addressee_id`,
      }),
      this.addUnique({
        schema: 'public',
        table: 'profiles',
        constraint: 'profiles_id_user_id_key',
        columns: ['id', 'user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'commission_requests',
        index: 'commission_requests_service_id_service_profile_id_idx_2fbc3c39',
        columns: ['service_id', 'service_profile_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'commission_requests',
        index: 'commission_requests_service_profile_id_artist_id_idx_dedf7571',
        columns: ['service_profile_id', 'artist_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'conversations',
        index: 'conversations_commission_pair_23b0b380',
        expression: sql`LEAST(user1_id, user2_id), GREATEST(user1_id, user2_id), request_id`,
        extras: { where: sql`request_id IS NOT NULL`, unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'conversations',
        index: 'conversations_direct_pair_7ba55586',
        expression: sql`LEAST(user1_id, user2_id), GREATEST(user1_id, user2_id)`,
        extras: { where: sql`request_id IS NULL`, unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'friendships',
        index: 'friendships_unordered_pair_e5a62693',
        expression: sql`LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id)`,
        extras: { unique: true },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'commission_requests',
        foreignKey: {
          name: 'commission_requests_service_id_service_profile_id_fkey',
          columns: ['service_id', 'service_profile_id'],
          references: {
            schema: 'public',
            table: 'commission_services',
            columns: ['id', 'profile_id'],
          },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'commission_requests',
        foreignKey: {
          name: 'commission_requests_service_profile_id_artist_id_fkey',
          columns: ['service_profile_id', 'artist_id'],
          references: { schema: 'public', table: 'profiles', columns: ['id', 'user_id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
