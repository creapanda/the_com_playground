#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/0647f58d3e62eee67ef801f0a0f33264e49703f2487eccf990a76a98a9101417/contract';
import startContract from '../../snapshots/0647f58d3e62eee67ef801f0a0f33264e49703f2487eccf990a76a98a9101417/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/ba5a15ccbdc3f383cc6a25b487c7c0f8cdddb486655b5c26c5fc01db6bc5d01b/contract';
import endContract from '../../snapshots/ba5a15ccbdc3f383cc6a25b487c7c0f8cdddb486655b5c26c5fc01db6bc5d01b/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, rawSql, sql } from '@prisma/orm-postgres/migration';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';

const migrationDb = postgres({ contract: contractFromJson<End>(endContract) });
const conversations = migrationDb.sql.public.conversations;

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropConstraint({
        schema: 'public',
        table: 'conversations',
        constraint: 'conversations_request_id_fkey',
        kind: 'foreignKey',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'conversations',
        index: 'conversations_request_id_idx_0aa129e0',
      }),
      this.addColumn({
        schema: 'public',
        table: 'conversations',
        column: col('request_artist_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'conversations',
        column: col('request_client_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'commission_requests',
        constraint: 'commission_requests_id_client_id_artist_id_key',
        columns: ['id', 'client_id', 'artist_id'],
      }),
      this.dataTransform(migrationDb.contract, 'backfill-commission-conversation-participants', {
        check: () => conversations.select('id').where((row, fns) => fns.and(
          fns.ne(row.request_id, null),
          fns.or(fns.eq(row.request_client_id, null), fns.eq(row.request_artist_id, null)),
        )).limit(1),
        run: () => migrationDb.raw.sql`
          UPDATE public.conversations AS conversation
          SET request_client_id = request.client_id, request_artist_id = request.artist_id
          FROM public.commission_requests AS request
          WHERE conversation.request_id = request.id
            AND (conversation.request_client_id IS NULL OR conversation.request_artist_id IS NULL)
        `.affectedCount().build(),
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'conversations',
        constraint: 'conversations_commission_participants_622fb796',
        expression: sql`
        CASE WHEN request_id IS NULL
          THEN request_client_id IS NULL AND request_artist_id IS NULL
          ELSE request_client_id IS NOT NULL AND request_artist_id IS NOT NULL AND (
            (user1_id = request_client_id AND user2_id = request_artist_id) OR
            (user1_id = request_artist_id AND user2_id = request_client_id)
          )
        END
      `,
      }),
      this.createIndex({
        schema: 'public',
        table: 'conversations',
        index: 'conversations_request_id_request_client_id_request_art_52fdc2ed',
        columns: ['request_id', 'request_client_id', 'request_artist_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'conversations',
        foreignKey: {
          name: 'conversations_request_id_request_client_id_request_artist_id_fk',
          columns: ['request_id', 'request_client_id', 'request_artist_id'],
          references: {
            schema: 'public',
            table: 'commission_requests',
            columns: ['id', 'client_id', 'artist_id'],
          },
          onDelete: 'setNull',
        },
      }),
      // PSL has no trigger declaration. Keep the SQL and its validation in the migration.
      rawSql({
        id: 'messaging.participant_guards',
        label: 'Install conversation and message participant guards',
        operationClass: 'additive',
        target: { id: 'postgres' },
        precheck: [{
          description: 'The conversation and message tables exist',
          sql: `SELECT to_regclass('public.conversations') IS NOT NULL
                   AND to_regclass('public.messages') IS NOT NULL`,
        }],
        execute: [
          {
            description: 'Create the conversation participant guard',
            sql: `
              CREATE FUNCTION public.guard_conversation_participants()
              RETURNS trigger LANGUAGE plpgsql AS $guard$
              BEGIN
                IF TG_OP = 'UPDATE' THEN
                  IF LEAST(NEW.user1_id, NEW.user2_id) IS DISTINCT FROM LEAST(OLD.user1_id, OLD.user2_id)
                    OR GREATEST(NEW.user1_id, NEW.user2_id) IS DISTINCT FROM GREATEST(OLD.user1_id, OLD.user2_id)
                  THEN
                    RAISE EXCEPTION USING ERRCODE = '23514',
                      MESSAGE = 'An existing conversation cannot be assigned to a different pair of users',
                      CONSTRAINT = 'conversations_fixed_participants';
                  END IF;
                  IF NEW.request_id IS NOT DISTINCT FROM OLD.request_id THEN
                    RETURN NEW;
                  END IF;
                END IF;

                IF NEW.request_id IS NULL THEN
                  NEW.request_client_id := NULL;
                  NEW.request_artist_id := NULL;
                ELSE
                  SELECT client_id, artist_id
                    INTO NEW.request_client_id, NEW.request_artist_id
                    FROM public.commission_requests
                    WHERE id = NEW.request_id;
                  IF NOT FOUND THEN
                    RAISE EXCEPTION USING ERRCODE = '23503',
                      MESSAGE = 'The linked commission request does not exist',
                      CONSTRAINT = 'conversations_request_id_request_client_id_request_artist_id_fk';
                  END IF;
                END IF;
                RETURN NEW;
              END;
              $guard$`,
          },
          {
            description: 'Guard conversation participant changes and fill linked commission parties',
            sql: `
              CREATE TRIGGER conversations_participant_guard
              BEFORE INSERT OR UPDATE OF user1_id, user2_id, request_id ON public.conversations
              FOR EACH ROW EXECUTE FUNCTION public.guard_conversation_participants()`,
          },
          {
            description: 'Create the message sender guard',
            sql: `
              CREATE FUNCTION public.guard_message_sender()
              RETURNS trigger LANGUAGE plpgsql AS $guard$
              DECLARE
                participant_one uuid;
                participant_two uuid;
              BEGIN
                SELECT user1_id, user2_id INTO participant_one, participant_two
                  FROM public.conversations
                  WHERE id = NEW.conversation_id
                  FOR KEY SHARE;
                IF FOUND AND NEW.sender_id NOT IN (participant_one, participant_two) THEN
                  RAISE EXCEPTION USING ERRCODE = '23514',
                    MESSAGE = 'The sender must be a participant in the conversation',
                    CONSTRAINT = 'messages_sender_in_conversation';
                END IF;
                RETURN NEW;
              END;
              $guard$`,
          },
          {
            description: 'Guard message inserts and sender or conversation changes',
            sql: `
              CREATE TRIGGER messages_sender_guard
              BEFORE INSERT OR UPDATE OF conversation_id, sender_id ON public.messages
              FOR EACH ROW EXECUTE FUNCTION public.guard_message_sender()`,
          },
          {
            // CREATE TRIGGER holds a write-blocking lock until commit, so this
            // validates old messages without letting another legacy write slip in.
            description: 'Reject existing messages whose sender is outside the conversation',
            sql: `
              DO $validate$
              BEGIN
                IF EXISTS (
                  SELECT 1
                  FROM public.messages m JOIN public.conversations c ON c.id = m.conversation_id
                  WHERE m.sender_id NOT IN (c.user1_id, c.user2_id)
                ) THEN
                  RAISE EXCEPTION USING ERRCODE = '23514',
                    MESSAGE = 'Existing messages include a sender outside the conversation',
                    CONSTRAINT = 'messages_sender_in_conversation';
                END IF;
              END;
              $validate$`,
          },
        ],
        postcheck: [{
          description: 'Both enabled participant guards are bound to their tables and functions',
          sql: `
            SELECT count(*) = 2
            FROM pg_catalog.pg_trigger
            WHERE NOT tgisinternal AND tgenabled IN ('O', 'A') AND (
              (tgname = 'conversations_participant_guard'
                AND tgrelid = 'public.conversations'::regclass
                AND tgfoid = to_regprocedure('public.guard_conversation_participants()'))
              OR
              (tgname = 'messages_sender_guard'
                AND tgrelid = 'public.messages'::regclass
                AND tgfoid = to_regprocedure('public.guard_message_sender()'))
            )`,
        }],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
