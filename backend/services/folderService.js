const mongoose = require("mongoose");
const Folder = require("../models/Folder");
const Media = require("../models/Media");
const ApiError = require("../utils/ApiError");

const fail = (message, status) => {
  throw new ApiError(status, message);
};

const validateName = (name) => {
  if (typeof name !== "string" || !name.trim()) fail("Folder name is required", 400);
  const trimmed = name.trim();
  if (trimmed.length > 120) fail("Folder name cannot exceed 120 characters", 400);
  return trimmed;
};

const ensureObjectId = (id, fieldName = "Folder") => {
  if (!mongoose.isValidObjectId(id)) fail(`${fieldName} id is invalid`, 400);
};

const findOwnedFolder = async (folderId, userId) => {
  ensureObjectId(folderId);
  const folder = await Folder.findOne({ _id: folderId, user: userId });
  if (!folder) fail("Folder not found", 404);
  return folder;
};

const ensureUniqueName = async (name, userId, parentFolder, excludeId) => {
  const query = { user: userId, parentFolder: parentFolder || null, name };
  if (excludeId) query._id = { $ne: excludeId };
  if (await Folder.exists(query)) fail("A folder with this name already exists here", 409);
};

const createFolder = async (userId, { name, parentFolder = null }) => {
  const normalizedName = validateName(name);
  let parent = null;
  if (parentFolder) parent = await findOwnedFolder(parentFolder, userId);
  await ensureUniqueName(normalizedName, userId, parent?._id || null);
  try {
    return await Folder.create({ name: normalizedName, user: userId, parentFolder: parent?._id || null });
  } catch (error) {
    if (error.code === 11000) fail("A folder with this name already exists here", 409);
    throw error;
  }
};

const listFolders = async (userId, parentFolder) => {
  let parent = null;
  if (parentFolder !== undefined) {
    if (parentFolder) parent = await findOwnedFolder(parentFolder, userId);
    else if (parentFolder !== null) fail("parentFolder must be a folder id", 400);
  }
  const folders = await Folder.find({ user: userId, parentFolder: parent?._id || null }).sort({ name: 1 });
  return { folders, currentParent: parent?._id || null };
};

const getFolder = async (folderId, userId) => {
  const folder = await findOwnedFolder(folderId, userId);

  // Resolve breadcrumbs safely with a depth limit
  const path = [];
  let currentParentId = folder.parentFolder;
  let depth = 0;
  const MAX_DEPTH = 50;

  while (currentParentId && depth < MAX_DEPTH) {
    const parentFolder = await Folder.findOne({ _id: currentParentId, user: userId });
    if (!parentFolder) break;
    path.unshift(parentFolder);
    currentParentId = parentFolder.parentFolder;
    depth++;
  }

  return { folder, path };
};
const renameFolder = async (folderId, userId, name) => {
  const folder = await findOwnedFolder(folderId, userId);
  const normalizedName = validateName(name);
  if (folder.name === normalizedName) return folder;
  await ensureUniqueName(normalizedName, userId, folder.parentFolder, folder._id);
  try {
    folder.name = normalizedName;
    return await folder.save();
  } catch (error) {
    if (error.code === 11000) fail("A folder with this name already exists here", 409);
    throw error;
  }
};

const deleteFolder = async (folderId, userId) => {
  const folder = await findOwnedFolder(folderId, userId);

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const hasChildren = await Folder.exists({
      user: userId,
      parentFolder: folder._id
    }).session(session);

    const hasActiveMedia = await Media.exists({
      user: userId,
      folder: folder._id,
      isDeleted: { $ne: true }
    }).session(session);

    if (hasChildren || hasActiveMedia) {
      throw new ApiError(409, "Only empty folders can be deleted");
    }

    // Detach TRASHED media so they don't become orphaned when restored
    await Media.updateMany(
      { user: userId, folder: folder._id, isDeleted: true },
      { $set: { folder: null } },
      { session }
    );

    const result = await Folder.deleteOne(
      { _id: folder._id, user: userId },
      { session }
    );

    if (result.deletedCount !== 1) {
      throw new ApiError(404, "Folder not found");
    }

    await session.commitTransaction();
    return { message: "Folder deleted" };
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    await session.endSession();
  }
};

const moveFolder = async (folderId, userId, parentFolderId) => {
  const folder = await findOwnedFolder(folderId, userId);

  let destination = null;
  if (parentFolderId !== undefined && parentFolderId !== null) {
    destination = await findOwnedFolder(parentFolderId, userId);
  }

  const destinationId = destination ? String(destination._id) : null;
  const sourceIdStr = String(folder._id);

  if (destinationId === sourceIdStr) {
    fail("Cannot move a folder into itself", 409);
  }

  // Cycle detection: Walk up from destination to root. If we hit sourceId, it's a cycle.
  let currentId = destinationId;
  let depth = 0;
  const MAX_DEPTH = 50;
  while (currentId && depth < MAX_DEPTH) {
    if (currentId === sourceIdStr) {
      fail("Cannot move a folder into its own descendant", 409);
    }
    const currentFolder = await Folder.findOne({ _id: currentId, user: userId });
    if (!currentFolder) break;
    currentId = currentFolder.parentFolder ? String(currentFolder.parentFolder) : null;
    depth++;
  }

  if (depth >= MAX_DEPTH) {
    fail("Folder hierarchy too deep or corrupted", 400);
  }

  // Avoid duplicate sibling name
  if (String(folder.parentFolder) !== destinationId) {
    await ensureUniqueName(folder.name, userId, destination ? destination._id : null, folder._id);
  } else {
    // Already in this folder
    return folder;
  }

  try {
    folder.parentFolder = destination ? destination._id : null;
    return await folder.save();
  } catch (error) {
    if (error.code === 11000) fail("A folder with this name already exists here", 409);
    throw error;
  }
};

const searchFolders = async (userId, search) => {
  if (!search || !search.trim()) return [];
  return await Folder.find({
    user: userId,
    name: { $regex: search.trim(), $options: 'i' }
  }).limit(20);
};

module.exports = { createFolder, listFolders, getFolder, renameFolder, deleteFolder, moveFolder, searchFolders };
