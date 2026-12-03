"use strict";

import mongoose from "mongoose";

const ExamSpecificationSchema = new mongoose.Schema(
  {
    examId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TypingExam",
      required: true,
      unique: true,
      index: true,
    },

    quickFacts: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    speedRequirements: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },

    interfaceRules: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },

    errorCounting: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    categoryLimits: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },

    skillTests: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },

    officialSources: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },

    faq: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },

    instructions: {
      type: [String],
      default: [],
    },

    status: {
      type: String,
      enum: ["DRAFT", "PUBLISHED"],
      default: "DRAFT",
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

const ExamSpecification = mongoose.model(
  "ExamSpecification",
  ExamSpecificationSchema,
);

export default ExamSpecification;
