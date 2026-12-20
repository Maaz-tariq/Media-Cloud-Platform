const folderService = require("../services/folderService");

const userIdFor = (req) => req.user._id || req.user.id;
const respond = (handler, successStatus = 200) => async (req, res) => {
  try {
    const data = await handler(req);
    res.status(successStatus).json(data);
  } catch (error) {
    res.status(error.status || error.statusCode || 500).json({ message: error.message });
  }
};

const createFolder = respond(async (req) => {
  const folder = await folderService.createFolder(userIdFor(req), req.body || {});
  return { message: "Folder created", folder };
}, 201);

const listFolders = respond(async (req) => folderService.listFolders(userIdFor(req), req.query.parentFolder));
const getFolder = respond(async (req) => await folderService.getFolder(req.params.id, userIdFor(req)));
const renameFolder = respond(async (req) => ({ message: "Folder renamed", folder: await folderService.renameFolder(req.params.id, userIdFor(req), req.body?.name) }));
const deleteFolder = respond(async (req) => folderService.deleteFolder(req.params.id, userIdFor(req)));
const moveFolder = respond(async (req) => ({ message: "Folder moved", folder: await folderService.moveFolder(req.params.id, userIdFor(req), req.body?.parentFolder) }));

module.exports = { createFolder, listFolders, getFolder, renameFolder, deleteFolder, moveFolder };
