const mongoose = require("mongoose");

const mediaSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    fileName: {
      type: String,
      required: true,
    },

    fileType: {
      type: String,
      required: true,
    },

    mediaType: {
      type: String,
      enum: ["image", "video", "audio", "other"],
      required: true,
    },

    fileSize: {
      type: Number,
      required: true,
    },

    fileUrl: {
      type: String,
      required: true,
    },
    storagePath: {
      type: String,
      required: true
    },
    isShared: {
      type: Boolean,
      default: false
    },
    sharedAt: {
      type: Date
    },

    // --- Soft Delete ---
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    isFavorite: {
      type: Boolean,
      default: false,
    },
    folder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Folder",
      default: null,
      index: true,
    },
    // These markers make a cross-system permanent deletion recoverable. They
    // are only set after a user explicitly chooses "Delete Forever".
    permanentDeleteInProgress: {
      type: Boolean,
      default: false,
    },
    storageDeletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

// Compound index: efficiently query a user's active or trashed files
mediaSchema.index({ user: 1, isDeleted: 1 });

module.exports = mongoose.model("Media", mediaSchema);
