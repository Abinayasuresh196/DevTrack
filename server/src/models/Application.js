import mongoose from "mongoose";

const applicationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    companyName: { type: String, required: true, trim: true, maxlength: 120 },
    jobRole: { type: String, required: true, trim: true, maxlength: 120 },
    jobDescription: { type: String, trim: true, maxlength: 10000, default: "" },
    companyWebsite: {
      type: String,
      trim: true,
      validate: {
        validator(value) {
          if (!value) return true;
          try {
            const url = new URL(value);
            return url.protocol === "http:" || url.protocol === "https:";
          } catch {
            return false;
          }
        },
        message: "Company website must be a valid http or https URL",
      },
    },
    source: { type: String, trim: true, maxlength: 80, default: "" },
    location: { type: String, trim: true, maxlength: 120, default: "" },
    workMode: {
      type: String,
      enum: ["Remote", "Hybrid", "On-site"],
      default: "On-site",
    },
    salary: { type: String, trim: true, maxlength: 80, default: "" },
    appliedDate: { type: Date, required: true },
    deadline: { type: Date },
    interviewDate: { type: Date },
    status: {
      type: String,
      enum: ["Wishlist", "Applied", "Assessment", "Interview", "Selected", "Rejected", "Withdrawn"],
      default: "Wishlist",
    },
    notes: { type: String, trim: true, maxlength: 5000, default: "" },
  },
  { timestamps: true },
);

// Match status-filtered, newest-applied list queries.
applicationSchema.index({ user: 1, status: 1, appliedDate: -1 });
// Match recent records for a user.
applicationSchema.index({ user: 1, createdAt: -1 });

export default mongoose.model("Application", applicationSchema);
