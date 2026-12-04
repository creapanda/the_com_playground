#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/d132fffbcf3c1f39dda7575926bcb8941803ff69efd1a7a78200537107a13166/contract';
import endContract from '../../snapshots/d132fffbcf3c1f39dda7575926bcb8941803ff69efd1a7a78200537107a13166/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'art_styles',
        columns: [
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'artist_styles',
        columns: [
          col('profile_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('style_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['profile_id', 'style_id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'comments',
        columns: [
          col('content', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('deleted_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('parent_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('post_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'commission_requests',
        columns: [
          col('artist_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('budget', 'numeric(12,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 2 } },
          }),
          col('client_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('deadline', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('service_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'commission_requests_status_check_46130be5',
            sql`"status" IN ('PENDING', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'commission_services',
        columns: [
          col('base_price', 'numeric(12,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 2 } },
          }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('estimated_days', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('is_active', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('profile_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('sample_image_url', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'communities',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('creator_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('rules', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'community_members',
        columns: [
          col('community_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('joined_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('role', 'text', {
            notNull: true,
            default: lit('MEMBER'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['community_id', 'user_id']),
          checkExpression(
            'community_members_role_check_fb894489',
            sql`"role" IN ('ADMIN', 'MODERATOR', 'MEMBER')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'conversations',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('request_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('user1_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('user2_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'copyright_report_actions',
        columns: [
          col('action', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('actor_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('note', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('report_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'copyright_report_actions_action_check_faf14a50',
            sql`"action" IN ('HIDE', 'RESTORE', 'RESOLVE', 'REJECT', 'REPORTER_RESPONSE', 'AUTHOR_RESPONSE')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'copyright_reports',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('evidence_urls', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('reason', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('reporter_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('target_post_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'copyright_reports_status_check_5d131880',
            sql`"status" IN ('PENDING', 'HIDDEN_TEMP', 'RESOLVED', 'REJECTED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'friendships',
        columns: [
          col('addressee_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('requester_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'friendships_status_check_ec882826',
            sql`"status" IN ('PENDING', 'ACCEPTED', 'BLOCKED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'likes',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('post_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['user_id', 'post_id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'messages',
        columns: [
          col('attachment_url', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('content', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('conversation_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('is_read', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('sender_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'posts',
        columns: [
          col('community_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('content', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('copyright_agreed', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('deleted_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('hidden_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('media_urls', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
          col('post_type', 'text', {
            notNull: true,
            default: lit('ARTWORK'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'posts_post_type_check_a9d0b673',
            sql`"post_type" IN ('ARTWORK', 'LOOKING_FOR_ARTIST', 'DISCUSSION')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'profiles',
        columns: [
          col('avatar_url', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('bio', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('display_name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('is_open_for_commission', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('social_links', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'users',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('deleted_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('email', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('is_verified', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('password_hash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('role', 'text', {
            notNull: true,
            default: lit('MEMBER'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('ACTIVE'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('users_role_check_49b83496', sql`"role" IN ('MEMBER', 'ADMIN')`),
          checkExpression(
            'users_status_check_18a7fd43',
            sql`"status" IN ('ACTIVE', 'SUSPENDED', 'BANNED')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'art_styles',
        constraint: 'art_styles_name_key',
        columns: ['name'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'communities',
        constraint: 'communities_name_key',
        columns: ['name'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'conversations',
        constraint: 'conversations_user1_id_user2_id_request_id_key',
        columns: ['user1_id', 'user2_id', 'request_id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'friendships',
        constraint: 'friendships_requester_id_addressee_id_key',
        columns: ['requester_id', 'addressee_id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'profiles',
        constraint: 'profiles_user_id_key',
        columns: ['user_id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'users',
        constraint: 'users_email_key',
        columns: ['email'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'artist_styles',
        index: 'artist_styles_profile_id_idx_ff36b76a',
        columns: ['profile_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'artist_styles',
        index: 'artist_styles_style_id_idx_cc3dbe7b',
        columns: ['style_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'comments',
        index: 'comments_parent_id_idx_ab33b399',
        columns: ['parent_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'comments',
        index: 'comments_post_id_created_at_idx_8d9a7346',
        columns: ['post_id', 'created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'comments',
        index: 'comments_post_id_idx_865a6df2',
        columns: ['post_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'comments',
        index: 'comments_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'commission_requests',
        index: 'commission_requests_artist_id_idx_7b897fc3',
        columns: ['artist_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'commission_requests',
        index: 'commission_requests_artist_id_status_idx_526a63f9',
        columns: ['artist_id', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'commission_requests',
        index: 'commission_requests_client_id_idx_1bb5a570',
        columns: ['client_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'commission_requests',
        index: 'commission_requests_client_id_status_idx_9682399e',
        columns: ['client_id', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'commission_requests',
        index: 'commission_requests_service_id_idx_cd05e196',
        columns: ['service_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'commission_services',
        index: 'commission_services_profile_id_idx_ff36b76a',
        columns: ['profile_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'commission_services',
        index: 'commission_services_profile_id_is_active_idx_0e99ec1e',
        columns: ['profile_id', 'is_active'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'communities',
        index: 'communities_creator_id_idx_c8bab67a',
        columns: ['creator_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'community_members',
        index: 'community_members_community_id_idx_8f9b1f97',
        columns: ['community_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'community_members',
        index: 'community_members_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'conversations',
        index: 'conversations_request_id_idx_0aa129e0',
        columns: ['request_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'conversations',
        index: 'conversations_user1_id_idx_819ba31b',
        columns: ['user1_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'conversations',
        index: 'conversations_user2_id_idx_4477b390',
        columns: ['user2_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'copyright_report_actions',
        index: 'copyright_report_actions_actor_id_idx_69a2164d',
        columns: ['actor_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'copyright_report_actions',
        index: 'copyright_report_actions_report_id_created_at_idx_9deaec94',
        columns: ['report_id', 'created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'copyright_report_actions',
        index: 'copyright_report_actions_report_id_idx_6f6640fd',
        columns: ['report_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'copyright_reports',
        index: 'copyright_reports_reporter_id_idx_3eeed9a0',
        columns: ['reporter_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'copyright_reports',
        index: 'copyright_reports_status_created_at_idx_1bbe8adf',
        columns: ['status', 'created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'copyright_reports',
        index: 'copyright_reports_target_post_id_idx_b2c5cefb',
        columns: ['target_post_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'copyright_reports',
        index: 'copyright_reports_target_post_id_status_idx_ca601d9b',
        columns: ['target_post_id', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'friendships',
        index: 'friendships_addressee_id_idx_f39f06f5',
        columns: ['addressee_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'friendships',
        index: 'friendships_addressee_id_status_idx_0fb9f5ef',
        columns: ['addressee_id', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'friendships',
        index: 'friendships_requester_id_idx_bfe3ec03',
        columns: ['requester_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'likes',
        index: 'likes_post_id_idx_865a6df2',
        columns: ['post_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'likes',
        index: 'likes_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'messages',
        index: 'messages_conversation_id_created_at_idx_13048a6f',
        columns: ['conversation_id', 'created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'messages',
        index: 'messages_conversation_id_idx_0c3639df',
        columns: ['conversation_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'messages',
        index: 'messages_sender_id_idx_311853a4',
        columns: ['sender_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'posts',
        index: 'posts_community_id_created_at_idx_8f200642',
        columns: ['community_id', 'created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'posts',
        index: 'posts_community_id_idx_8f9b1f97',
        columns: ['community_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'posts',
        index: 'posts_post_type_created_at_idx_ca4ca6b2',
        columns: ['post_type', 'created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'posts',
        index: 'posts_user_id_created_at_idx_b562028f',
        columns: ['user_id', 'created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'posts',
        index: 'posts_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'profiles',
        index: 'profiles_is_open_for_commission_idx_48aa2611',
        columns: ['is_open_for_commission'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'users',
        index: 'users_role_status_idx_e87879e1',
        columns: ['role', 'status'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'artist_styles',
        foreignKey: {
          name: 'artist_styles_profile_id_fkey',
          columns: ['profile_id'],
          references: { schema: 'public', table: 'profiles', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'artist_styles',
        foreignKey: {
          name: 'artist_styles_style_id_fkey',
          columns: ['style_id'],
          references: { schema: 'public', table: 'art_styles', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'comments',
        foreignKey: {
          name: 'comments_post_id_fkey',
          columns: ['post_id'],
          references: { schema: 'public', table: 'posts', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'comments',
        foreignKey: {
          name: 'comments_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'comments',
        foreignKey: {
          name: 'comments_parent_id_fkey',
          columns: ['parent_id'],
          references: { schema: 'public', table: 'comments', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'commission_requests',
        foreignKey: {
          name: 'commission_requests_client_id_fkey',
          columns: ['client_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'commission_requests',
        foreignKey: {
          name: 'commission_requests_artist_id_fkey',
          columns: ['artist_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'commission_requests',
        foreignKey: {
          name: 'commission_requests_service_id_fkey',
          columns: ['service_id'],
          references: { schema: 'public', table: 'commission_services', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'commission_services',
        foreignKey: {
          name: 'commission_services_profile_id_fkey',
          columns: ['profile_id'],
          references: { schema: 'public', table: 'profiles', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'communities',
        foreignKey: {
          name: 'communities_creator_id_fkey',
          columns: ['creator_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'community_members',
        foreignKey: {
          name: 'community_members_community_id_fkey',
          columns: ['community_id'],
          references: { schema: 'public', table: 'communities', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'community_members',
        foreignKey: {
          name: 'community_members_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'conversations',
        foreignKey: {
          name: 'conversations_user1_id_fkey',
          columns: ['user1_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'conversations',
        foreignKey: {
          name: 'conversations_user2_id_fkey',
          columns: ['user2_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'conversations',
        foreignKey: {
          name: 'conversations_request_id_fkey',
          columns: ['request_id'],
          references: { schema: 'public', table: 'commission_requests', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'copyright_report_actions',
        foreignKey: {
          name: 'copyright_report_actions_report_id_fkey',
          columns: ['report_id'],
          references: { schema: 'public', table: 'copyright_reports', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'copyright_report_actions',
        foreignKey: {
          name: 'copyright_report_actions_actor_id_fkey',
          columns: ['actor_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'copyright_reports',
        foreignKey: {
          name: 'copyright_reports_reporter_id_fkey',
          columns: ['reporter_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'copyright_reports',
        foreignKey: {
          name: 'copyright_reports_target_post_id_fkey',
          columns: ['target_post_id'],
          references: { schema: 'public', table: 'posts', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'friendships',
        foreignKey: {
          name: 'friendships_requester_id_fkey',
          columns: ['requester_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'friendships',
        foreignKey: {
          name: 'friendships_addressee_id_fkey',
          columns: ['addressee_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'likes',
        foreignKey: {
          name: 'likes_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'likes',
        foreignKey: {
          name: 'likes_post_id_fkey',
          columns: ['post_id'],
          references: { schema: 'public', table: 'posts', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'messages',
        foreignKey: {
          name: 'messages_conversation_id_fkey',
          columns: ['conversation_id'],
          references: { schema: 'public', table: 'conversations', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'messages',
        foreignKey: {
          name: 'messages_sender_id_fkey',
          columns: ['sender_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'posts',
        foreignKey: {
          name: 'posts_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'posts',
        foreignKey: {
          name: 'posts_community_id_fkey',
          columns: ['community_id'],
          references: { schema: 'public', table: 'communities', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'profiles',
        foreignKey: {
          name: 'profiles_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
