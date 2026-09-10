const express = require("express");
const protect = require("../middleware/authMiddleware");
const controller = require("../controllers/folderController");

const router = express.Router();

router.post("/", protect, controller.createFolder);
router.get("/", protect, controller.listFolders);
router.get("/:id", protect, controller.getFolder);
router.patch("/:id", protect, controller.renameFolder);
router.patch("/:id/move", protect, controller.moveFolder);
router.delete("/:id", protect, controller.deleteFolder);

module.exports = router;
