import bcrypt from "bcryptjs";
import User from "../models/User.js";
import {
  authCookieName,
  clearAuthCookieOptions,
  issueSessionCookie,
} from "../middleware/authMiddleware.js";
import {
  GoogleSignInError,
  signInWithGoogle,
} from "../services/googleSignIn.js";
import {
  googleCredentialSchema,
  loginSchema,
  registerSchema,
} from "../validators/authValidators.js";

const passwordSaltRounds = 12;

function validationError(response, issues) {
  return response.status(400).json({
    success: false,
    message: "Invalid request data",
    errors: issues.map(({ path, message }) => ({
      field: path.join("."),
      message,
    })),
  });
}

function safeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

export async function register(request, response, next) {
  const result = registerSchema.safeParse(request.body);

  if (!result.success) {
    return validationError(response, result.error.issues);
  }

  try {
    const { name, email, password } = result.data;
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return response.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, passwordSaltRounds);
    const user = await User.create({ name, email, password: hashedPassword });

    return response.status(201).json({
      success: true,
      user: safeUser(user),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return response.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
    }

    return next(error);
  }
}

export async function login(request, response, next) {
  const result = loginSchema.safeParse(request.body);

  if (!result.success) {
    return validationError(response, result.error.issues);
  }

  try {
    const { email, password } = result.data;
    const user = await User.findOne({ email }).select("+password");
    // Google-only accounts have no password hash and cannot use password sign-in.
    const passwordMatches = user?.password
      ? await bcrypt.compare(password, user.password)
      : false;

    if (!user || !passwordMatches) {
      return response.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    issueSessionCookie(response, user);
    return response.status(200).json({
      success: true,
      user: safeUser(user),
    });
  } catch (error) {
    return next(error);
  }
}

export async function googleSignIn(request, response, next) {
  const result = googleCredentialSchema.safeParse(request.body);

  if (!result.success) {
    return validationError(response, result.error.issues);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();

  if (!clientId) {
    return response.status(503).json({
      success: false,
      message: "Google sign-in is not configured",
    });
  }

  try {
    const user = await signInWithGoogle({
      credential: result.data.credential,
      clientId,
    });

    issueSessionCookie(response, user);
    return response.status(200).json({
      success: true,
      user: safeUser(user),
    });
  } catch (error) {
    if (error instanceof GoogleSignInError) {
      return response.status(error.status).json({
        success: false,
        message: error.message,
      });
    }

    return next(error);
  }
}

export function logout(request, response) {
  response.clearCookie(authCookieName, clearAuthCookieOptions());
  return response.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
}

export async function getCurrentUser(request, response, next) {
  try {
    const user = await User.findById(request.userId);

    if (!user) {
      return response.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    return response.status(200).json({
      success: true,
      user: safeUser(user),
    });
  } catch (error) {
    return next(error);
  }
}
