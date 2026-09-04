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

const getFolder = (folderId, userId) => findOwnedFolder(folderId, userId);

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
  const [hasChildren, hasMedia] = await Promise.all([
    Folder.exists({ user: userId, parentFolder: folder._id }),
    Media.exists({ user: userId, folder: folder._id }),
  ]);
  if (hasChildren || hasMedia) fail("Only empty folders can be deleted", 409);
  const result = await Folder.deleteOne({ _id: folder._id, user: userId });
  if (result.deletedCount !== 1) fail("Folder not found", 404);
  return { message: "Folder deleted" };
};

module.exports = { createFolder, listFolders, getFolder, renameFolder, deleteFolder };
