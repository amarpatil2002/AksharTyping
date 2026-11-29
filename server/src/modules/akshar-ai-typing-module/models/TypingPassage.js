
import mongoose from "mongoose";
const schema = new mongoose.Schema({
  examId: { type: mongoose.Schema.Types.ObjectId, ref: 'TypingExam', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  language: { type: String, required: true, trim: true, lowercase: true },
  text: { type: String, required: true, maxlength: 30000 },
  status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE', index: true },
}, { timestamps: true });
const TypingPassage = mongoose.model("TypingPassage", schema);
export default TypingPassage;
