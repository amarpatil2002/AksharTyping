import UserPreference from "../models/UserPreference.js";
import {
  getAuthenticatedUserId,
  validateAuthenticatedUserId,
  findActiveUser,
  ensureResourceDocument,
} from "../../../utils/userResource.js";

const sendServerError = (res, error, message) => {
  console.error(message, error);
  return res.status(500).json({
    success: false,
    message: "Something went wrong. Please try again later.",
  });
};

const getOrCreatePreferences = (userId) =>
  ensureResourceDocument(UserPreference, userId);

export const getUserPreferences = async (req, res) => {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!validateAuthenticatedUserId(userId)) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }

    const user = await findActiveUser(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "Active user account not found." });
    }

    const preferences = await getOrCreatePreferences(userId);
    return res.status(200).json({
      success: true,
      message: "Preferences fetched successfully.",
      data: { preferences },
    });
  } catch (error) {
    return sendServerError(res, error, "Get user preferences error:");
  }
};

export const updateTypingPreferences = async (req, res) => {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!validateAuthenticatedUserId(userId)) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }

    const user = await findActiveUser(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "Active user account not found." });
    }

    const preferences = await UserPreference.findOneAndUpdate(
      { userId },
      {
        $set: req.validatedBody,
        $setOnInsert: { userId },
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
        runValidators: true,
        context: "query",
      }
    );

    return res.status(200).json({
      success: true,
      message: "Typing preferences updated successfully.",
      data: { typing: {
        typingLanguage: preferences.typingLanguage,
        keyboardLayout: preferences.keyboardLayout,
        preferredFont: preferences.preferredFont,
        targetWpm: preferences.targetWpm,
        preferredDurationSeconds: preferences.preferredDurationSeconds,
        examType: preferences.examType,
        practiceDifficulty: preferences.practiceDifficulty,
      } },
    });
  } catch (error) {
    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({ success: false, message: "Invalid typing preference data." });
    }
    return sendServerError(res, error, "Update typing preferences error:");
  }
};

export const updateNotificationPreferences = async (req, res) => {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!validateAuthenticatedUserId(userId)) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }

    const user = await findActiveUser(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "Active user account not found." });
    }

    // Dot notation is essential: only supplied notification keys are changed.
    const setData = Object.fromEntries(
      Object.entries(req.validatedBody).map(([key, value]) => [
        `notifications.${key}`,
        value,
      ])
    );

    const preferences = await UserPreference.findOneAndUpdate(
      { userId },
      {
        $set: setData,
        $setOnInsert: { userId },
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
        runValidators: true,
        context: "query",
      }
    );

    return res.status(200).json({
      success: true,
      message: "Notification preferences updated successfully.",
      data: { notifications: preferences.notifications },
    });
  } catch (error) {
    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({ success: false, message: "Invalid notification preference data." });
    }
    return sendServerError(res, error, "Update notification preferences error:");
  }
};

export const updateAppearancePreferences = async (req, res) => {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!validateAuthenticatedUserId(userId)) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }

    const user = await findActiveUser(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "Active user account not found." });
    }

    const preferences = await UserPreference.findOneAndUpdate(
      { userId },
      {
        $set: req.validatedBody,
        $setOnInsert: { userId },
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
        runValidators: true,
        context: "query",
      }
    );

    return res.status(200).json({
      success: true,
      message: "Appearance preferences updated successfully.",
      data: {
        appearance: {
          theme: preferences.theme,
          appLanguage: preferences.appLanguage,
          timezone: preferences.timezone,
        },
      },
    });
  } catch (error) {
    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({ success: false, message: "Invalid appearance preference data." });
    }
    return sendServerError(res, error, "Update appearance preferences error:");
  }
};
