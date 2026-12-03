// import mongoose from "mongoose";
// const schema = new mongoose.Schema(
//   {
//     name: { type: String, required: true, trim: true, maxlength: 200 },
//     code: {
//       type: String,
//       required: true,
//       unique: true,
//       uppercase: true,
//       trim: true,
//       maxlength: 100,
//     },
//     authority: { type: String, required: true, trim: true, maxlength: 100 },
//     post: { type: String, required: true, trim: true, maxlength: 150 },
//     language: { type: String, required: true, trim: true, lowercase: true },
//     examType: {
//       type: String,
//       enum: ["WORD", "CHARACTER", "HYBRID"],
//       required: true,
//     },
//     durationSeconds: { type: Number, required: true, min: 1, max: 7200 },
//     engineId: { type: String, required: true, trim: true, index: true },
//     status: {
//       type: String,
//       enum: ["DRAFT", "ACTIVE", "INACTIVE"],
//       default: "DRAFT",
//       index: true,
//     },
//   },
//   { timestamps: true },
// );
// const TypingExam = mongoose.model("TypingExam", schema);
// export default TypingExam;

import mongoose from "mongoose";

const schema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 100,
    },

    authority: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    scope: {
      type: String,
      enum: ["CENTRAL", "STATE"],
      required: true,
      index: true,
    },

    state: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
      index: true,
    },

    post: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    language: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },

    examType: {
      type: String,
      enum: ["WORD", "CHARACTER", "HYBRID"],
      required: true,
    },

    durationSeconds: {
      type: Number,
      required: true,
      min: 1,
      max: 7200,
    },

    // engineId: {
    //   type: String,
    //   required: true,
    //   trim: true,
    //   index: true,
    // },

    status: {
      type: String,
      enum: ["DRAFT", "ACTIVE", "INACTIVE"],
      default: "DRAFT",
      index: true,
    },
  },
  { timestamps: true },
);

const TypingExam = mongoose.model("TypingExam", schema);

export default TypingExam;
