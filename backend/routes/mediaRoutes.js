const express = require("express");

const router = express.Router();

const protect = require("../middleware/authMiddleware");

const upload = require("../middleware/uploadMiddleware")


const {
    uploadMedia,
    getUserMedia,
    deleteMedia,
    searchMedia,
    renameMedia,
    getDownloadUrl,
    getTrashedMedia,
    setFavorite,
    getFavoriteMedia,
    moveMedia,
    restoreMedia,
    permanentlyDeleteMedia,
} = require("../controllers/mediaController");

router.get(
    "/",
    protect,
    getUserMedia);

router.post(
    "/upload",
    protect,
    upload.single("file"),
     uploadMedia);

router.get(
    "/search",
    protect,
    searchMedia
);

// Must come before /:id routes so Express doesn't treat "trash" as an id param
router.get(
    "/trash",
    protect,
    getTrashedMedia
);

router.get("/favorites", protect, getFavoriteMedia);

router.patch("/:id/favorite", protect, setFavorite);

router.patch("/:id/folder", protect, moveMedia);

router.patch("/:id/restore", protect, restoreMedia);

router.delete("/:id/permanent", protect, permanentlyDeleteMedia);

router.delete(
    "/:id",
    protect,
    deleteMedia
);

router.patch(
    "/:id/rename",
    protect,
    renameMedia
)

router.get(
    "/:id/download-url",
    protect,
    getDownloadUrl
);

module.exports = router;
