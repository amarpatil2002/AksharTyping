import mongoose from "mongoose";
import User from "../models/User.js";

export const getAuthenticatedUserId = (req) =>
  req.user?.id ?? req.user?._id ?? req.user?.userId ?? null;

export const validateAuthenticatedUserId = (userId) =>
  Boolean(userId && mongoose.isObjectIdOrHexString(userId));

export const findActiveUser = async (userId) =>
  User.findOne({
    _id: userId,
    role: "user",
    status: "active",
  }).select("_id name email emailVerified avatarUrl role status categoryGroup createdAt updatedAt lastLoginAt");

export const ensureResourceDocument = async (Model, userId) =>
  Model.findOneAndUpdate(
    { userId },
    { $setOnInsert: { userId } },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
      runValidators: true,
    }
  );
