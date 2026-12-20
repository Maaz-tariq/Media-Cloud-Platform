const supabase = require("../config/supabase");
const Media = require("../models/Media");
const Folder = require("../models/Folder");
const mongoose = require("mongoose");
const { ShareLink } = require("../models/ShareLink");
const { v4: uuidv4 } = require("uuid");

const uploadMedia = async (file, userId, folderId = null) => {
  if (!file) {
    const error = new Error("No file uploaded");
    error.status = 400;
    throw error;
  }

  let destinationFolder = null;
  if (folderId !== null && folderId !== undefined && folderId !== "") {
    if (!mongoose.isValidObjectId(folderId)) {
      const error = new Error("Folder id is invalid");
      error.status = 400;
      throw error;
    }
    destinationFolder = await Folder.findOne({ _id: folderId, user: userId });
    if (!destinationFolder) {
      const error = new Error("Folder not found");
      error.status = 404;
      throw error;
    }
  }

  const uniqueName = uuidv4() + "-" + file.originalname;

  // Upload to Supabase
  const { data, error: uploadError } = await supabase.storage
    .from("media-files")
    .upload(uniqueName, file.buffer, {
      contentType: file.mimetype,
    });

  if (uploadError) {
    const error = new Error(uploadError.message);
    error.status = 500;
    throw error;
  }

  // Get public URL
  const { data: { publicUrl } } = supabase.storage
    .from("media-files")
    .getPublicUrl(uniqueName);

  // Detect media type
  let mediaType = "other";
  if (file.mimetype.startsWith("image")) mediaType = "image";
  else if (file.mimetype.startsWith("video")) mediaType = "video";
  else if (file.mimetype.startsWith("audio")) mediaType = "audio";

  // Save metadata
  const media = await Media.create({
    user: userId,
    fileName: file.originalname,
    fileType: file.mimetype,
    mediaType,
    fileSize: file.size,
    fileUrl: publicUrl,
    storagePath: uniqueName,
    folder: destinationFolder ? destinationFolder._id : null,
  });

  return media;
};

const getUserMedia = async (userId, queryParams = {}) => {
    const { search, sort, type, folder, page = 1 } = queryParams;

    // Base query: only this user's ACTIVE (non-trashed) files
    let query = { user: userId, isDeleted: { $ne: true } };

    // The default listing is the root directory. MongoDB's null match includes
    // legacy documents where the folder field does not yet exist.
    if (folder) {
        if (!mongoose.isValidObjectId(folder)) {
            const error = new Error("Folder id is invalid");
            error.status = 400;
            throw error;
        }
        const ownedFolder = await Folder.exists({ _id: folder, user: userId });
        if (!ownedFolder) {
            const error = new Error("Folder not found");
            error.status = 404;
            throw error;
        }
        query.folder = folder;
    } else {
        query.folder = null;
    }

    // Search Filter
    if (search) {
        query.fileName = { $regex: search, $options: 'i' };
    }

    // Type Filter
    if (type) {
        query.mediaType = { $regex: type, $options: 'i' };
    }

    // Sort Logic
    let sortOption = { createdAt: -1 }; // Default: newest
    if (sort === 'oldest') sortOption = { createdAt: 1 };
    if (sort === 'largest') sortOption = { fileSize: -1 };
    if (sort === 'smallest') sortOption = { fileSize: 1 };

    // Pagination Logic
    const limit = 10;
    const skip = (parseInt(page) - 1) * limit;

    // Execute the database query
    const media = await Media.find(query)
        .sort(sortOption)
        .skip(skip)
        .limit(limit);

    const totalResults = await Media.countDocuments(query);
    const totalPages = Math.ceil(totalResults / limit);

    return {
        media,
        currentPage: parseInt(page),
        totalPages,
        totalResults
    };
};

const deleteMedia = async (mediaId, userId) => {
  // Use findOneAndUpdate for an atomic ownership + active-state check.
  // Only transitions media that belongs to this user AND is currently active.
  const media = await Media.findOneAndUpdate(
    { _id: mediaId, user: userId, isDeleted: { $ne: true } },
    { $set: { isDeleted: true, deletedAt: new Date() } },
    { new: true }
  );

  if (!media) {
    // Could be: not found, wrong owner, or already trashed.
    // Check whether it exists at all to give a useful error.
    const exists = await Media.findOne({ _id: mediaId, user: userId });
    if (!exists) {
      const error = new Error("Media not found");
      error.status = 404;
      throw error;
    }
    const error = new Error("Media is already in Trash");
    error.status = 409;
    throw error;
  }

  // Supabase file is intentionally NOT deleted — it must remain for restore.
  return { message: "File moved to Trash" };
};

const renameMedia = async (id, userId, name) => {
  if (typeof name !== "string" || !name || !name.trim()) {
    const error = new Error("Filename cannot be empty or blank");
    error.status = 400;
    throw error;
  }

  name = name.trim();

  const userInputLastDot = name.lastIndexOf(".");
  if (userInputLastDot !== -1) {
    name = name.substring(0, userInputLastDot);
  }

  if (!name.trim()) {
    const error = new Error("Filename body cannot be empty");
    error.status = 400;
    throw error;
  }

  if (name.length > 255) {
    const error = new Error("Filename exceeds maximum length of 255 characters");
    error.status = 400;
    throw error;
  }

  const dangerousChars = /[\/\\:\*\?"<>\|]|\.\./;
  if (dangerousChars.test(name)) {
    const error = new Error("Invalid characters detected");
    error.status = 400;
    throw error;
  }

  const mediaItem = await Media.findOne({ _id: id, user: userId, isDeleted: { $ne: true } });

  if (!mediaItem) {
    const error = new Error("Media not found");
    error.status = 404;
    throw error;
  }

  const originalLastDotIndex = mediaItem.fileName.lastIndexOf(".");
  const extension = originalLastDotIndex !== -1 ? mediaItem.fileName.substring(originalLastDotIndex) : "";
  const newFileName = name + extension;

  if (mediaItem.fileName === newFileName) {
    return mediaItem; 
  }

  mediaItem.fileName = newFileName;
  await mediaItem.save();

  return mediaItem;
};

const searchMedia = async (userId, options) => {
  let { search, type, sort = 'newest', page, limit } = options;

  // Base query: only active (non-trashed) media for this user
  const searchQuery = { user: userId, isDeleted: { $ne: true } };

  if (search && search.trim()) {
    searchQuery.fileName = { $regex: search.trim(), $options: 'i' };
  }

  if (type && type.trim()) {
    searchQuery.mediaType = type.trim();
  }

  let sortQuery = {};
  switch (sort) {
    case 'oldest':
      sortQuery = { createdAt: 1 };
      break;
    case 'largest':
      sortQuery = { fileSize: -1 };
      break;
    case 'smallest':
      sortQuery = { fileSize: 1 };
      break;
    case 'newest':
    default:
      sortQuery = { createdAt: -1 };
      break;
  }

  const totalResults = await Media.countDocuments(searchQuery);
  
  const totalPages = Math.ceil(totalResults / limit) || 1;

  if (page > totalPages) {
    page = totalPages;
  }

  const skip = (page - 1) * limit;

  const media = await Media.find(searchQuery)
    .sort(sortQuery)
    .skip(skip)
    .limit(limit);

  return {
    currentPage: page,
    totalPages,
    totalResults,
    media
  };
};

const getDownloadUrl = async (id, userId) => {
    // Reject if media is not found, not owned by user, or currently trashed
    const mediaItem = await Media.findOne({ _id: id, user: userId, isDeleted: { $ne: true } });

    if (!mediaItem) {
        const error = new Error("Media not found or unauthorized");
        error.status = 404;
        throw error;
    }

    // Generate signed URL using Supabase Storage (5-minute expiry)
    const { data, error: signedUrlError } = await supabase.storage
        .from('media-files')
        .createSignedUrl(mediaItem.storagePath, 300, {
            download: mediaItem.fileName
        });

    if (signedUrlError) {
        const error = new Error("Failed to generate secure download URL");
        error.status = 500;
        throw error;
    }

    return { downloadUrl: data.signedUrl };
};

const getTrashedMedia = async (userId, queryParams = {}) => {
    const { page = 1 } = queryParams;
    const limit = 10;
    const skip = (parseInt(page) - 1) * limit;

    const query = { user: userId, isDeleted: true };

    const media = await Media.find(query)
        .sort({ deletedAt: -1 })
        .skip(skip)
        .limit(limit);

    const totalResults = await Media.countDocuments(query);
    const totalPages = Math.ceil(totalResults / limit) || 1;

    return {
        media,
        currentPage: parseInt(page),
        totalPages,
        totalResults
    };
};

const setFavorite = async (mediaId, userId, isFavorite) => {
  if (typeof isFavorite !== "boolean") {
    const error = new Error("isFavorite must be a boolean");
    error.status = 400;
    throw error;
  }

  const media = await Media.findOneAndUpdate(
    { _id: mediaId, user: userId, isDeleted: { $ne: true } },
    { $set: { isFavorite } },
    { new: true }
  );
  if (!media) {
    const error = new Error("Media not found or unavailable");
    error.status = 404;
    throw error;
  }
  return media;
};

const getFavoriteMedia = async (userId, queryParams = {}) => {
  let page = Number.parseInt(queryParams.page, 10) || 1;
  const limit = 10;
  const query = { user: userId, isFavorite: true, isDeleted: { $ne: true } };
  const totalResults = await Media.countDocuments(query);
  const totalPages = Math.max(Math.ceil(totalResults / limit), 1);
  page = Math.min(page, totalPages);
  const media = await Media.find(query)
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);
  return { media, currentPage: page, totalPages, totalResults };
};

const moveMedia = async (mediaId, userId, folderId) => {
  if (!mongoose.isValidObjectId(mediaId)) {
    const error = new Error("Media id is invalid");
    error.status = 400;
    throw error;
  }
  if (folderId === undefined) {
    const error = new Error("folderId is required and must be a folder id or null");
    error.status = 400;
    throw error;
  }

  const existingMedia = await Media.findOne({ _id: mediaId, user: userId });
  if (!existingMedia) {
    const error = new Error("Media not found");
    error.status = 404;
    throw error;
  }
  if (existingMedia.isDeleted) {
    const error = new Error("Trashed media cannot be moved");
    error.status = 409;
    throw error;
  }

  let destination = null;
  if (folderId !== null) {
    if (!mongoose.isValidObjectId(folderId)) {
      const error = new Error("Folder id is invalid");
      error.status = 400;
      throw error;
    }
    destination = await Folder.findOne({ _id: folderId, user: userId });
    if (!destination) {
      const error = new Error("Destination folder not found");
      error.status = 404;
      throw error;
    }
  }

  // This update deliberately changes only the MongoDB folder reference.
  const media = await Media.findOneAndUpdate(
    { _id: mediaId, user: userId, isDeleted: { $ne: true } },
    { $set: { folder: destination ? destination._id : null } },
    { new: true }
  );
  if (!media) {
    const error = new Error("Trashed media cannot be moved");
    error.status = 409;
    throw error;
  }
  return media;
};

const restoreMedia = async (mediaId, userId) => {
  // A file whose permanent deletion has started cannot safely be restored:
  // its storage object may already be gone.
  const media = await Media.findOneAndUpdate(
    {
      _id: mediaId,
      user: userId,
      isDeleted: true,
      permanentDeleteInProgress: { $ne: true },
      storageDeletedAt: null,
    },
    { $set: { isDeleted: false, deletedAt: null } },
    { new: true }
  );

  if (media) return media;

  const existing = await Media.findOne({ _id: mediaId, user: userId });
  if (!existing) {
    const error = new Error("Media not found");
    error.status = 404;
    throw error;
  }
  if (!existing.isDeleted) {
    const error = new Error("Media is already active");
    error.status = 409;
    throw error;
  }

  const error = new Error("Media is being permanently deleted and cannot be restored");
  error.status = 409;
  throw error;
};

const permanentlyDeleteMedia = async (mediaId, userId) => {
  // Claim the operation before touching storage. This prevents two concurrent
  // requests from deleting the object and document independently.
  const media = await Media.findOneAndUpdate(
    {
      _id: mediaId,
      user: userId,
      isDeleted: true,
      permanentDeleteInProgress: { $ne: true },
    },
    { $set: { permanentDeleteInProgress: true } },
    { new: true }
  );

  if (!media) {
    const existing = await Media.findOne({ _id: mediaId, user: userId });
    if (!existing) {
      const error = new Error("Media not found");
      error.status = 404;
      throw error;
    }
    if (!existing.isDeleted) {
      const error = new Error("Only media in Trash can be permanently deleted");
      error.status = 409;
      throw error;
    }
    const error = new Error("Permanent deletion is already in progress");
    error.status = 409;
    throw error;
  }

  try {
    // If an earlier attempt removed storage but failed later, skip directly to
    // database cleanup on retry. The marker keeps this detectable/recoverable.
    if (!media.storageDeletedAt) {
      const { error: storageError } = await supabase.storage
        .from("media-files")
        .remove([media.storagePath]);

      if (storageError) {
        const error = new Error("Failed to permanently delete the stored file");
        error.status = 502;
        throw error;
      }

      await Media.updateOne(
        { _id: media._id, permanentDeleteInProgress: true },
        { $set: { storageDeletedAt: new Date() } }
      );
    }

    // Share links point at Media through mediaId and must not outlive it.
    await ShareLink.deleteMany({ mediaId: media._id });

    const result = await Media.deleteOne({
      _id: media._id,
      user: userId,
      isDeleted: true,
      permanentDeleteInProgress: true,
    });
    if (result.deletedCount !== 1) {
      const error = new Error("Failed to permanently delete media metadata");
      error.status = 500;
      throw error;
    }

    return { message: "File permanently deleted" };
  } catch (error) {
    // Release the claim for retries. If storage was already removed, its
    // persistent marker prevents a retry from attempting to restore or remove
    // it again; the retry resumes database cleanup.
    await Media.updateOne(
      { _id: media._id, permanentDeleteInProgress: true },
      { $set: { permanentDeleteInProgress: false } }
    );
    throw error;
  }
};

module.exports = {
  getDownloadUrl,
  getTrashedMedia,
  setFavorite,
  getFavoriteMedia,
  moveMedia,
  restoreMedia,
  permanentlyDeleteMedia,
  uploadMedia,
  getUserMedia,
  deleteMedia,
  renameMedia,
  searchMedia,
};
