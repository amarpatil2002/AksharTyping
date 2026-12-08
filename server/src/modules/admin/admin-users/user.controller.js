import mongoose from "mongoose";
import User from "../../../models/User.js";

const ALLOWED_FIELDS = [
  "name",
  "email",
  "emailVerified",
  "avatarUrl",
  "role",
  "status",
  "categoryGroup",
];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const validateUserId = (userId) => mongoose.Types.ObjectId.isValid(userId);

const handleError = (res, error) => {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "Email already exists.",
    });
  }

  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  console.error("User controller error:", error);

  return res.status(500).json({
    success: false,
    message: "Internal server error.",
  });
};

const getAllowedFields = (body) => {
  const data = {};

  for (const field of ALLOWED_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      data[field] = body[field];
    }
  }

  if (data.name !== undefined) {
    data.name = String(data.name).trim();
  }

  if (data.email !== undefined) {
    data.email = String(data.email).trim().toLowerCase();
  }

  return data;
};

// =====================================================
// CREATE USER
// POST /api/admin/users
// =====================================================

export const createUser = async (req, res) => {
  try {
    const userData = getAllowedFields(req.body);

    if (!userData.name || !userData.email) {
      return res.status(400).json({
        success: false,
        message: "Name and email are required.",
      });
    }

    const user = await User.create(userData);

    return res.status(201).json({
      success: true,
      message: "User created successfully.",
      data: user,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// =====================================================
// GET ALL USERS
// GET /api/admin/users
// =====================================================

export const getAllUsers = async (req, res) => {
  try {
    const { search, role, status, categoryGroup, emailVerified } = req.query;

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));

    const skip = (page - 1) * limit;

    const filter = {};

    if (search?.trim()) {
      const searchRegex = new RegExp(escapeRegex(search.trim()), "i");

      filter.$or = [{ name: searchRegex }, { email: searchRegex }];
    }

    if (role) filter.role = role;
    if (status) filter.status = status;
    if (categoryGroup) filter.categoryGroup = categoryGroup;

    if (emailVerified !== undefined) {
      if (!["true", "false"].includes(emailVerified)) {
        return res.status(400).json({
          success: false,
          message: "emailVerified must be true or false.",
        });
      }

      filter.emailVerified = emailVerified === "true";
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select("-__v")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      User.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: "Users fetched successfully.",
      data: users,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPrevPage: page > 1,
      },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// =====================================================
// GET USER BY ID
// GET /api/admin/users/:userId
// =====================================================

export const getUserById = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!validateUserId(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    const user = await User.findById(userId).select("-__v");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "User fetched successfully.",
      data: user,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// =====================================================
// UPDATE USER
// PATCH /api/admin/users/:userId
// =====================================================

export const updateUser = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!validateUserId(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    const updateData = getAllowedFields(req.body);

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update.",
      });
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: updateData },
      {
        new: true,
        runValidators: true,
        context: "query",
      },
    ).select("-__v");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "User updated successfully.",
      data: user,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// =====================================================
// DELETE USER
// DELETE /api/admin/users/:userId
// =====================================================

export const deleteUser = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!validateUserId(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    const currentUserId = req.user?.id || req.user?._id || req.user?.userId;

    if (currentUserId && currentUserId.toString() === userId) {
      return res.status(403).json({
        success: false,
        message: "You cannot delete your own account.",
      });
    }

    const user = await User.findByIdAndDelete(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "User deleted successfully.",
      data: {
        userId: user._id,
      },
    });
  } catch (error) {
    return handleError(res, error);
  }
};
