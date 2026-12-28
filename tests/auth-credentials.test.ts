import assert from "node:assert/strict";
import test from "node:test";
import { hashPassword, normalizeEmail, verifyPassword } from "../src/modules/auth/credentials";

test("normalizeEmail trims and lowercases an address", () => {
  assert.equal(normalizeEmail("  Artist+1@Example.COM  "), "artist+1@example.com");
});

test("password hashes verify only the original password", async () => {
  const password = "correct horse battery staple!";
  const encoded = await hashPassword(password);

  assert.match(encoded, /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
  assert.equal(await verifyPassword(password, encoded), true);
  assert.equal(await verifyPassword("incorrect password", encoded), false);
});

test("password verification rejects missing and malformed hashes", async () => {
  assert.equal(await verifyPassword("anything", null), false);
  assert.equal(await verifyPassword("anything", "not-a-password-hash"), false);
  assert.equal(await verifyPassword("anything", "scrypt$bad-salt$00"), false);
});
