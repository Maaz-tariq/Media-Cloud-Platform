const folderService = require('../services/folderService');
const mediaService = require('../services/mediaService');

const searchAll = async (req, res, next) => {
    try {
        const userId = req.user._id;
        const { q } = req.query;

        if (!q || !q.trim()) {
            return res.json({ folders: [], media: [] });
        }

        const folders = await folderService.searchFolders(userId, q);
        
        // Use existing searchMedia function with limit 50 and page 1
        // It already enforces isDeleted: { $ne: true } and ownership
        const mediaResult = await mediaService.searchMedia(userId, {
            search: q,
            limit: 50,
            page: 1,
            sort: 'newest'
        });

        res.json({
            folders,
            media: mediaResult.media || []
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    searchAll
};
