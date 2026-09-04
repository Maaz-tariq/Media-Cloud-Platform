const mongoose = require("mongoose");

const folderSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    parentFolder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Folder",
      default: null,
    },
  },
  { timestamps: true }
);

// Supports a user's direct-child listing and prevents duplicate sibling names.
folderSchema.index({ user: 1, parentFolder: 1, name: 1 }, { unique: true });

module.exports = mongoose.model("Folder", folderSchema);
