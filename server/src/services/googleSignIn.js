import { OAuth2Client } from "google-auth-library";
import User from "../models/User.js";

const googleIssuers = new Set(["accounts.google.com", "https://accounts.google.com"]);

export class GoogleSignInError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "GoogleSignInError";
    this.status = status;
  }
}

// Verifies the ID token signature, expiry, and audience against our client ID.
export function createGoogleVerifier(clientId) {
  const client = new OAuth2Client(clientId);

  return async (credential) => {
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: clientId,
    });
    return ticket.getPayload();
  };
}

// Checks the claims that the signature check does not cover, then reduces the
// payload to the fields DevTrack uses.
export function normalizeGooglePayload(payload) {
  if (!payload || typeof payload.sub !== "string" || payload.sub.length === 0) {
    throw new GoogleSignInError(401, "Google sign-in could not be verified");
  }

  if (!googleIssuers.has(payload.iss)) {
    throw new GoogleSignInError(401, "Google sign-in could not be verified");
  }

  if (payload.email_verified !== true || typeof payload.email !== "string") {
    throw new GoogleSignInError(403, "Your Google email address must be verified to sign in");
  }

  const email = payload.email.trim().toLowerCase();
  const name = (typeof payload.name === "string" ? payload.name.trim() : "")
    .slice(0, 100) || email.split("@")[0].slice(0, 100) || "DevTrack user";

  return { googleId: payload.sub, email, name };
}

// Finds the matching account, links an existing account by verified email,
// or creates a new Google-only account. Existing password hashes are untouched.
export async function resolveGoogleUser(profile, store) {
  const byGoogleId = await store.findByGoogleId(profile.googleId);
  if (byGoogleId) {
    return byGoogleId;
  }

  const byEmail = await store.findByEmail(profile.email);
  if (byEmail) {
    if (byEmail.googleId && byEmail.googleId !== profile.googleId) {
      throw new GoogleSignInError(409, "This email is already linked to a different Google account");
    }
    return store.linkGoogleId(byEmail, profile.googleId);
  }

  return store.create({
    name: profile.name,
    email: profile.email,
    googleId: profile.googleId,
  });
}

export const mongoUserStore = {
  findByGoogleId(googleId) {
    return User.findOne({ googleId }).select("+googleId");
  },

  findByEmail(email) {
    return User.findOne({ email }).select("+googleId");
  },

  async linkGoogleId(user, googleId) {
    try {
      await User.updateOne({ _id: user._id }, { $set: { googleId } });
    } catch (error) {
      if (error?.code === 11000) {
        throw new GoogleSignInError(409, "This Google account is already linked to another DevTrack account");
      }
      throw error;
    }
    user.googleId = googleId;
    return user;
  },

  async create(fields) {
    try {
      return await User.create(fields);
    } catch (error) {
      if (error?.code === 11000) {
        throw new GoogleSignInError(409, "An account with this email already exists");
      }
      throw error;
    }
  },
};

// Full sign-in: verify the credential, then resolve the DevTrack user.
export async function signInWithGoogle({
  credential,
  clientId,
  verify = createGoogleVerifier(clientId),
  store = mongoUserStore,
}) {
  let payload;
  try {
    payload = await verify(credential);
  } catch {
    throw new GoogleSignInError(401, "Google sign-in could not be verified");
  }

  const profile = normalizeGooglePayload(payload);
  return resolveGoogleUser(profile, store);
}
