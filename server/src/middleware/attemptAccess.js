import crypto from "node:crypto";

import TypingAttempt from "../modules/akshar-ai-typing-module/models/TypingAttempt.js";
import { fail } from "../modules/akshar-ai-typing-module/utils/http.js";

// --------------------------------------------------
// HASH GUEST ACCESS TOKEN
// --------------------------------------------------

export function hashGuestAccessToken(token) {
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

// --------------------------------------------------
// VERIFY GUEST ACCESS TOKEN
// --------------------------------------------------

function matchesGuestToken(token, storedHash) {
  if (
    typeof token !== "string" ||
    token.length === 0 ||
    token.length > 256 ||
    typeof storedHash !== "string" ||
    !/^[a-f\d]{64}$/i.test(storedHash)
  ) {
    return false;
  }

  const providedHash = Buffer.from(hashGuestAccessToken(token), "hex");
  const expectedHash = Buffer.from(storedHash, "hex");

  return crypto.timingSafeEqual(providedHash, expectedHash);
}

// --------------------------------------------------
// GET REQUESTER USER ID
// --------------------------------------------------

function requesterUserId(req) {
  return req.user?.id || req.user?._id || req.user?.userId || null;
}

// --------------------------------------------------
// AUTHORIZE ATTEMPT ACCESS
// --------------------------------------------------

export async function authorizeAttemptAccess(req, res, next) {
  try {
    const attemptId = req.validatedParams?.attemptId;

    if (!attemptId) {
      return fail(res, 400, "Attempt ID is required.");
    }

    const attempt = await TypingAttempt.findById(attemptId).select(
      "+guestAccessTokenHash",
    );

    if (!attempt) {
      return fail(res, 404, "Attempt not found.");
    }

    const authenticatedUserId = requesterUserId(req);

    // --------------------------------------------------
    // DEMO ATTEMPT
    // --------------------------------------------------

    if (attempt.isDemo === true) {
      const expiry = attempt.expiresAt
        ? new Date(attempt.expiresAt).getTime()
        : NaN;

      if (!Number.isFinite(expiry) || expiry <= Date.now()) {
        return fail(res, 404, "Attempt not found.");
      }

      // AUTHENTICATED USER + DEMO
      if (attempt.userId) {
        if (
          !authenticatedUserId ||
          String(attempt.userId) !== String(authenticatedUserId)
        ) {
          return fail(res, 404, "Attempt not found.");
        }
      }

      // GUEST USER + DEMO
      else {
        const cookieName = `typing_guest_${attempt.id}`;
        const guestToken = req.cookies?.[cookieName];

        if (!matchesGuestToken(guestToken, attempt.guestAccessTokenHash)) {
          return fail(res, 404, "Attempt not found.");
        }
      }
    }

    // --------------------------------------------------
    // ACTUAL ATTEMPT
    // --------------------------------------------------
    else {
      if (
        !authenticatedUserId ||
        !attempt.userId ||
        String(attempt.userId) !== String(authenticatedUserId)
      ) {
        return fail(res, 404, "Attempt not found.");
      }
    }

    // --------------------------------------------------
    // AUTHORIZED ATTEMPT
    // --------------------------------------------------

    req.typingAttempt = attempt;

    return next();
  } catch (error) {
    return next(error);
  }
}
