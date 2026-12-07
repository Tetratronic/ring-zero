import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

async function applyMigrations(db) {
  const migrations = (
    await readdir(new URL('../prisma/migrations', import.meta.url))
  )
    .filter((name) => name !== 'migration_lock.toml')
    .sort();
  assert.ok(migrations.length > 0, 'expected at least one Prisma migration');
  for (const name of migrations) {
    const sql = await readFile(
      new URL(`../prisma/migrations/${name}/migration.sql`, import.meta.url),
      'utf8',
    );
    await db.exec(sql);
  }
}

test('like notifications deduplicate per recipient, actor, and post while allowing multiple comments', async () => {
  const db = new PGlite();
  try {
    await applyMigrations(db);
    await db.exec(`
      INSERT INTO "User" ("id", "username", "updatedAt") VALUES
        ('author', 'author', now()), ('alice', 'alice', now()), ('bob', 'bob', now());
      INSERT INTO "Notification" ("id", "recipientId", "actorId", "likedPostId", "href", "text", "read") VALUES
        ('one', 'author', 'alice', 'a', '/dashboard/posts/a', 'liked your post.', true),
        ('two', 'author', 'bob', 'a', '/dashboard/posts/a', 'liked your post.', false),
        ('three', 'author', 'alice', 'b', '/dashboard/posts/b', 'liked your post.', false),
        ('four', 'author', 'alice', NULL, '/dashboard/posts/a', 'commented on your post.', false),
        ('five', 'author', 'alice', NULL, '/dashboard/posts/a', 'commented on your post.', false);
    `);

    const duplicate = await db.query(`
      INSERT INTO "Notification" ("id", "recipientId", "actorId", "href", "text", "likedPostId")
      VALUES ('again', 'author', 'alice', '/dashboard/posts/a', 'liked your post.', 'a')
      ON CONFLICT DO NOTHING RETURNING "id"
    `);
    assert.equal(duplicate.rows.length, 0);

    const { rows } = await db.query(
      'SELECT "id", "likedPostId", "read" FROM "Notification" ORDER BY "id"',
    );
    assert.deepEqual(rows, [
      { id: 'five', likedPostId: null, read: false },
      { id: 'four', likedPostId: null, read: false },
      { id: 'one', likedPostId: 'a', read: true },
      { id: 'three', likedPostId: 'b', read: false },
      { id: 'two', likedPostId: 'a', read: false },
    ]);
  } finally {
    await db.close();
  }
});

test('init migration defines two-factor defaults on User', async () => {
  const db = new PGlite();
  try {
    await applyMigrations(db);
    await db.exec(`
      INSERT INTO "User" ("id", "username", "updatedAt") VALUES ('alice', 'alice', now());
    `);

    const { rows } = await db.query(
      'SELECT "twoFactorEnabled", "twoFactorSecret", "twoFactorRecoveryCodeHashes", "twoFactorLastUsedStep" FROM "User" WHERE "id" = \'alice\'',
    );
    assert.deepEqual(rows, [
      {
        twoFactorEnabled: false,
        twoFactorSecret: null,
        twoFactorRecoveryCodeHashes: [],
        twoFactorLastUsedStep: null,
      },
    ]);
  } finally {
    await db.close();
  }
});

test('complete migration history defines global, team, and chat roles without ban columns', async () => {
  const db = new PGlite();
  try {
    await applyMigrations(db);

    await db.exec(`
      INSERT INTO "User" ("id", "username", "updatedAt")
      VALUES ('new-user', 'new-user', now());
    `);

    const { rows: banColumns } = await db.query(`
      SELECT "column_name"
      FROM information_schema.columns
      WHERE "table_schema" = 'public'
        AND "table_name" = 'User'
        AND "column_name" IN ('bannedAt', 'banReason')
    `);
    assert.deepEqual(banColumns, []);

    const { rows: users } = await db.query(
      'SELECT "id", "username", "role" FROM "User" ORDER BY "id"',
    );
    assert.deepEqual(users, [
      { id: 'new-user', username: 'new-user', role: 'USER' },
    ]);

    const { rows: globalRoles } = await db.query(`
      SELECT "typname" FROM "pg_type" WHERE "typname" = 'GlobalRole'
    `);
    assert.deepEqual(globalRoles, [{ typname: 'GlobalRole' }]);

    const { rows: localRoles } = await db.query(`
      SELECT "table_name", "udt_name"
      FROM information_schema.columns
      WHERE "table_schema" = 'public'
        AND "table_name" IN ('TeamMember', 'ConversationParticipant')
        AND "column_name" = 'role'
      ORDER BY "table_name"
    `);
    assert.deepEqual(localRoles, [
      {
        table_name: 'ConversationParticipant',
        udt_name: 'ConversationParticipantRole',
      },
      { table_name: 'TeamMember', udt_name: 'Role' },
    ]);

    const { rows: roleValues } = await db.query(`
      SELECT "typname", "enumlabel"
      FROM "pg_enum"
      JOIN "pg_type" ON "pg_type"."oid" = "pg_enum"."enumtypid"
      WHERE "typname" IN ('GlobalRole', 'Role', 'ConversationParticipantRole')
      ORDER BY "typname", "enumlabel"
    `);
    assert.deepEqual(roleValues, [
      { typname: 'ConversationParticipantRole', enumlabel: 'ADMIN' },
      { typname: 'ConversationParticipantRole', enumlabel: 'MEMBER' },
      { typname: 'ConversationParticipantRole', enumlabel: 'OWNER' },
      { typname: 'GlobalRole', enumlabel: 'ADMIN' },
      { typname: 'GlobalRole', enumlabel: 'MODERATOR' },
      { typname: 'GlobalRole', enumlabel: 'USER' },
      { typname: 'Role', enumlabel: 'ADMIN' },
      { typname: 'Role', enumlabel: 'OWNER' },
      { typname: 'Role', enumlabel: 'USER' },
    ]);
  } finally {
    await db.close();
  }
});
