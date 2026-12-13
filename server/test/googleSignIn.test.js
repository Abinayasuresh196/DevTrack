import { test } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import {
  GoogleSignInError,
  createGoogleVerifier,
  normalizeGooglePayload,
  resolveGoogleUser,
  signInWithGoogle,
} from "../src/services/googleSignIn.js";
import { authCookieName, issueSessionCookie } from "../src/middleware/authMiddleware.js";

const TEST_SECRET = "test-secret-that-is-at-least-32-characters-long";
process.env.JWT_SECRET = TEST_SECRET;

const validPayload = {
  sub: "google-subject-1",
  iss: "https://accounts.google.com",
  email: "  Student.Example@Gmail.com ",
  email_verified: true,
  name: "  Ada Student  ",
};

function fakeStore(initial = []) {
  const users = [...initial];
  return {
    users,
    async findByGoogleId(googleId) {
      return users.find((u) => u.googleId === googleId) ?? null;
    },
    async findByEmail(email) {
      return users.find((u) => u.email === email) ?? null;
    },
    async linkGoogleId(user, googleId) {
      user.googleId = googleId;
      return user;
    },
    async create(fields) {
      const user = { id: `new-${users.length + 1}`, ...fields };
      users.push(user);
      return user;
    },
  };
}

test("rejects a Google account whose email is not verified", () => {
  assert.throws(
    () => normalizeGooglePayload({ ...validPayload, email_verified: false }),
    (error) => error instanceof GoogleSignInError && error.status === 403,
  );
});

test("rejects a token from an unexpected issuer", () => {
  assert.throws(
    () => normalizeGooglePayload({ ...validPayload, iss: "https://evil.example.com" }),
    (error) => error instanceof GoogleSignInError && error.status === 401,
  );
});

test("rejects a payload without a Google subject", () => {
  assert.throws(
    () => normalizeGooglePayload({ ...validPayload, sub: "" }),
    (error) => error instanceof GoogleSignInError && error.status === 401,
  );
});

test("normalises a verified payload to the DevTrack profile fields", () => {
  assert.deepEqual(normalizeGooglePayload(validPayload), {
    googleId: "google-subject-1",
    email: "student.example@gmail.com",
    name: "Ada Student",
  });
});

test("falls back to the email local part when Google gives no name", () => {
  const profile = normalizeGooglePayload({ ...validPayload, name: undefined });
  assert.equal(profile.name, "student.example");
});

test("creates a new Google-only account without a password", async () => {
  const store = fakeStore();
  const user = await resolveGoogleUser(normalizeGooglePayload(validPayload), store);

  assert.equal(store.users.length, 1);
  assert.equal(user.googleId, "google-subject-1");
  assert.equal(user.email, "student.example@gmail.com");
  assert.equal("password" in user, false);
});

test("links an existing password account by verified email without touching its password", async () => {
  const existing = {
    id: "user-1",
    email: "student.example@gmail.com",
    password: "$2b$12$existing-hash-value",
    googleId: undefined,
  };
  const store = fakeStore([existing]);
  const user = await resolveGoogleUser(normalizeGooglePayload(validPayload), store);

  assert.equal(store.users.length, 1, "no duplicate account is created");
  assert.equal(user, existing);
  assert.equal(existing.googleId, "google-subject-1");
  assert.equal(existing.password, "$2b$12$existing-hash-value");
});

test("returns the account already linked to this Google subject", async () => {
  const linked = { id: "user-2", email: "student.example@gmail.com", googleId: "google-subject-1" };
  const store = fakeStore([linked]);
  const user = await resolveGoogleUser(normalizeGooglePayload(validPayload), store);

  assert.equal(user, linked);
  assert.equal(store.users.length, 1);
});

test("refuses to relink an email that belongs to a different Google subject", async () => {
  const other = { id: "user-3", email: "student.example@gmail.com", googleId: "someone-else" };
  const store = fakeStore([other]);

  await assert.rejects(
    resolveGoogleUser(normalizeGooglePayload(validPayload), store),
    (error) => error instanceof GoogleSignInError && error.status === 409,
  );
  assert.equal(other.googleId, "someone-else");
});

test("maps a failed token verification to a 401 without leaking the cause", async () => {
  await assert.rejects(
    signInWithGoogle({
      credential: "bad",
      clientId: "client-id",
      verify: async () => {
        throw new Error("Invalid token signature for audience xyz");
      },
      store: fakeStore(),
    }),
    (error) =>
      error instanceof GoogleSignInError &&
      error.status === 401 &&
      !error.message.includes("signature"),
  );
});

test("signs in a verified credential through the store", async () => {
  const store = fakeStore();
  const user = await signInWithGoogle({
    credential: "good",
    clientId: "client-id",
    verify: async () => validPayload,
    store,
  });

  assert.equal(user.googleId, "google-subject-1");
  assert.equal(store.users.length, 1);
});

test("the real verifier rejects a malformed credential", async () => {
  const verify = createGoogleVerifier("client-id.apps.googleusercontent.com");
  await assert.rejects(verify("not-a-jwt"));
});

test("issues the devtrack_token HttpOnly session cookie for the user", () => {
  const calls = [];
  const response = {
    cookie(name, value, options) {
      calls.push({ name, value, options });
    },
  };

  issueSessionCookie(response, { id: "user-42" });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].name, authCookieName);
  assert.equal(calls[0].options.httpOnly, true);
  assert.equal(calls[0].options.path, "/");
  assert.equal(calls[0].options.maxAge, 24 * 60 * 60 * 1000);

  const payload = jwt.verify(calls[0].value, TEST_SECRET);
  assert.equal(payload.sub, "user-42");
});
