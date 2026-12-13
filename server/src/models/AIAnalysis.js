import mongoose from "mongoose";

const aiAnalysisSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: { type: String, enum: [
        "job-match",
        "interview-questions",
        "interview-evaluation",
        "interview-live-report",
        "communication-evaluation",
      ], required: true },
    application: { type: mongoose.Schema.Types.ObjectId, ref: "Application" },
    inputHash: { type: String, required: true },
    result: { type: Object, required: true },
  },
  { timestamps: true },
);

aiAnalysisSchema.index({ user: 1, application: 1, createdAt: -1 });

export default mongoose.model("AIAnalysis", aiAnalysisSchema);
