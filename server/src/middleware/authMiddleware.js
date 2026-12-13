import jwt from "jsonwebtoken";

export const authCookieName = "devtrack_token";
export const authTokenMaxAge = 24 * 60 * 60 * 1000;

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must be configured with at least 32 characters");
  }

  return secret;
}

export function authCookieOptions() {
  const secure = process.env.NODE_ENV === "production";

  return {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
    path: "/",
    maxAge: authTokenMaxAge,
  };
}

// Shared by password login and Google sign-in so both issue the same session.
export function issueSessionCookie(response, user) {
  const token = jwt.sign({ sub: user.id }, getJwtSecret(), {
    expiresIn: "24h",
  });

  response.cookie(authCookieName, token, authCookieOptions());
}

export function clearAuthCookieOptions() {
  const { maxAge, ...options } = authCookieOptions();
  return options;
}

export function requireAuth(request, response, next) {
  const token = request.cookies?.[authCookieName];

  if (!token) {
    return response.status(401).json({
      success: false,
      message: "Authentication required",
    });
  }

  let secret;
  try {
    secret = getJwtSecret();
  } catch (error) {
    return next(error);
  }

  try {
    const payload = jwt.verify(token, secret);

    if (typeof payload !== "object" || typeof payload.sub !== "string") {
      return response.status(401).json({
        success: false,
        message: "Invalid or expired authentication",
      });
    }

    request.userId = payload.sub;
    return next();
  } catch {
    return response.status(401).json({
      success: false,
      message: "Invalid or expired authentication",
    });
  }
}
