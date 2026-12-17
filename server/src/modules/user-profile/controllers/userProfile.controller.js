import mongoose from "mongoose";
import fs from "node:fs/promises";

import UserProfile from "../../../models/UserProfile.js";
import User from "../../../models/User.js";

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

const getUserAndProfile = async (userId) => {
  const [user, profile] = await Promise.all([
    findActiveUser(userId),
    ensureResourceDocument(UserProfile, userId),
  ]);

  return { user, profile };
};

// GET: Complete profile
export const getCompleteProfile = async (req, res) => {
  try {
    const userId = getAuthenticatedUserId(req);

    if (!validateAuthenticatedUserId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const { user, profile } = await getUserAndProfile(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Active user account not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile fetched successfully.",
      data: { user, profile },
    });
  } catch (error) {
    return sendServerError(res, error, "Get complete profile error:");
  }
};

// GET: Personal profile
export const getPersonalProfile = async (req, res) => {
  try {
    const userId = getAuthenticatedUserId(req);

    if (!validateAuthenticatedUserId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const user = await findActiveUser(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Active user account not found.",
      });
    }

    const profile = await ensureResourceDocument(UserProfile, userId);

    return res.status(200).json({
      success: true,
      message: "Personal information fetched successfully.",
      data: {
        personal: {
          name: user.name,
          email: user.email,
          emailVerified: user.emailVerified,
          avatarUrl: user.avatarUrl,

          dateOfBirth: profile.dateOfBirth,
          gender: profile.gender,
          mobileNumber: profile.mobileNumber,
          mobileVerified: profile.mobileVerified,
          state: profile.state,
          district: profile.district,
        },
      },
    });
  } catch (error) {
    return sendServerError(res, error, "Get personal profile error:");
  }
};

// PATCH: Update account information
// Only name is editable. Email is never changed.
export const updateUserAccount = async (req, res) => {
  try {
    const userId = getAuthenticatedUserId(req);

    if (!validateAuthenticatedUserId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const user = await User.findOneAndUpdate(
      {
        _id: userId,
        role: "user",
        status: "active",
      },
      {
        $set: req.validatedBody,
      },
      {
        new: true,
        runValidators: true,
        context: "query",
      },
    ).select(
      "_id name email emailVerified avatarUrl role status categoryGroup createdAt updatedAt lastLoginAt",
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Active user account not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Account information updated successfully.",
      data: { user },
    });
  } catch (error) {
    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid account information.",
      });
    }

    return sendServerError(res, error, "Update user account error:");
  }
};

// PATCH: Update personal information
export const updatePersonalProfile = async (req, res) => {
  try {
    const userId = getAuthenticatedUserId(req);

    if (!validateAuthenticatedUserId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const user = await findActiveUser(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Active user account not found.",
      });
    }

    const profile = await UserProfile.findOneAndUpdate(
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
      },
    );

    return res.status(200).json({
      success: true,
      message: "Personal information updated successfully.",
      data: {
        personal: {
          name: user.name,
          email: user.email,
          emailVerified: user.emailVerified,
          avatarUrl: user.avatarUrl,

          dateOfBirth: profile.dateOfBirth,
          gender: profile.gender,
          mobileNumber: profile.mobileNumber,
          mobileVerified: profile.mobileVerified,
          state: profile.state,
          district: profile.district,
        },
      },
    });
  } catch (error) {
    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid personal profile data.",
      });
    }

    return sendServerError(res, error, "Update personal profile error:");
  }
};

// GET: Candidate profile
export const getCandidateProfile = async (req, res) => {
  try {
    const userId = getAuthenticatedUserId(req);

    if (!validateAuthenticatedUserId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const user = await findActiveUser(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Active user account not found.",
      });
    }

    const profile = await ensureResourceDocument(UserProfile, userId);

    return res.status(200).json({
      success: true,
      message: "Candidate profile fetched successfully.",
      data: {
        candidate: {
          categoryGroup: user.categoryGroup,
          educationQualification: profile.educationQualification,
          preferredExamIds: profile.preferredExamIds,
          preferredPost: profile.preferredPost,
          preparationStatus: profile.preparationStatus,
        },
      },
    });
  } catch (error) {
    return sendServerError(res, error, "Get candidate profile error:");
  }
};

// PATCH: Update candidate profile
// categoryGroup -> User model
// Other candidate fields -> UserProfile model
export const updateCandidateProfile = async (req, res) => {
  try {
    const userId = getAuthenticatedUserId(req);

    if (!validateAuthenticatedUserId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const user = await findActiveUser(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Active user account not found.",
      });
    }

    const { categoryGroup, ...profileFields } = req.validatedBody;

    let updatedUser = user;

    // Update categoryGroup in User model only when provided.
    if (categoryGroup !== undefined) {
      updatedUser = await User.findOneAndUpdate(
        {
          _id: userId,
          role: "user",
          status: "active",
        },
        {
          $set: { categoryGroup },
        },
        {
          new: true,
          runValidators: true,
          context: "query",
        },
      ).select("_id name email categoryGroup");

      if (!updatedUser) {
        return res.status(404).json({
          success: false,
          message: "Active user account not found.",
        });
      }
    }

    let profile;

    // Update UserProfile only when profile fields are provided.
    if (Object.keys(profileFields).length > 0) {
      profile = await UserProfile.findOneAndUpdate(
        { userId },
        {
          $set: profileFields,
          $setOnInsert: { userId },
        },
        {
          new: true,
          upsert: true,
          setDefaultsOnInsert: true,
          runValidators: true,
          context: "query",
        },
      );
    } else {
      profile = await ensureResourceDocument(UserProfile, userId);
    }

    return res.status(200).json({
      success: true,
      message: "Candidate profile updated successfully.",
      data: {
        candidate: {
          categoryGroup: updatedUser.categoryGroup,
          educationQualification: profile.educationQualification,
          preferredExamIds: profile.preferredExamIds,
          preferredPost: profile.preferredPost,
          preparationStatus: profile.preparationStatus,
        },
      },
    });
  } catch (error) {
    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid candidate profile data.",
      });
    }

    return sendServerError(res, error, "Update candidate profile error:");
  }
};

// GET: Avatar
export const getAvatar = async (req, res) => {
  try {
    const userId = getAuthenticatedUserId(req);

    if (!validateAuthenticatedUserId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const user = await findActiveUser(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Active user account not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Avatar fetched successfully.",
      data: {
        avatarUrl: user.avatarUrl,
      },
    });
  } catch (error) {
    return sendServerError(res, error, "Get avatar error:");
  }
};

// PATCH: Upload or replace avatar
export const updateAvatar = async (req, res) => {
  let uploadedFilePath;

  try {
    const userId = getAuthenticatedUserId(req);

    if (!validateAuthenticatedUserId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select an avatar image.",
      });
    }

    uploadedFilePath = req.file.path;

    const user = await findActiveUser(userId);

    if (!user) {
      await fs.unlink(uploadedFilePath).catch(() => {});

      return res.status(404).json({
        success: false,
        message: "Active user account not found.",
      });
    }

    const oldAvatarUrl = user.avatarUrl;

    const updatedUser = await User.findOneAndUpdate(
      {
        _id: userId,
        role: "user",
        status: "active",
      },
      {
        $set: {
          avatarUrl: req.file.path,
        },
      },
      {
        new: true,
        runValidators: true,
      },
    ).select("_id name avatarUrl");

    if (!updatedUser) {
      await fs.unlink(uploadedFilePath).catch(() => {});

      return res.status(404).json({
        success: false,
        message: "Active user account not found.",
      });
    }

    // Delete old local avatar after successful replacement.
    if (oldAvatarUrl && oldAvatarUrl !== uploadedFilePath) {
      await fs.unlink(oldAvatarUrl).catch(() => {});
    }

    return res.status(200).json({
      success: true,
      message: "Avatar updated successfully.",
      data: {
        avatarUrl: updatedUser.avatarUrl,
      },
    });
  } catch (error) {
    if (uploadedFilePath) {
      await fs.unlink(uploadedFilePath).catch(() => {});
    }

    return sendServerError(res, error, "Update avatar error:");
  }
};

// DELETE: Remove avatar
export const removeAvatar = async (req, res) => {
  try {
    const userId = getAuthenticatedUserId(req);

    if (!validateAuthenticatedUserId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const user = await findActiveUser(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Active user account not found.",
      });
    }

    const oldAvatarUrl = user.avatarUrl;

    const updatedUser = await User.findOneAndUpdate(
      {
        _id: userId,
        role: "user",
        status: "active",
      },
      {
        $set: {
          avatarUrl: null,
        },
      },
      {
        new: true,
      },
    ).select("_id name avatarUrl");

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: "Active user account not found.",
      });
    }

    if (oldAvatarUrl) {
      await fs.unlink(oldAvatarUrl).catch(() => {});
    }

    return res.status(200).json({
      success: true,
      message: "Avatar removed successfully.",
      data: {
        avatarUrl: null,
      },
    });
  } catch (error) {
    return sendServerError(res, error, "Remove avatar error:");
  }
};
