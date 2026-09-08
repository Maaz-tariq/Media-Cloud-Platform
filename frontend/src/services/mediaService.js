import api from '../api/axios';


export const getMedia = async (params) => {
    const response = await api.get('/media', { params }); 
    return response.data;
};

// working fine
export const uploadMedia = async (formData) => {
    const response = await api.post('/media/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
};

// working fine
export const renameMedia = async (id, newName) => {
    const response = await api.patch(`/media/${id}/rename`, { name: newName });
    return response.data;
};

// working fine
export const deleteMedia = async (id) => {
    const response = await api.delete(`/media/${id}`);
    return response.data;
};

export const getTrash = async (params) => {
    const response = await api.get('/media/trash', { params });
    return response.data;
};


export const getDownloadUrl = async (id) => {
    const response = await api.get(`/media/${id}/download-url`);
    return response.data;
};

export const createShareLink = async (mediaId, expiresInDays = null) => {
    const response = await api.post(`/media/${mediaId}/shares`, { 
        expiresInDays 
    });
    return response.data;
};

export const getShareMetadata = async (token) => {
    const response = await api.get(`/public/shares/${token}`);
    return response.data;
};

export const restoreMedia = async (id) => {
    const response = await api.patch(`/media/${id}/restore`);
    return response.data;
};

export const permanentlyDeleteMedia = async (id) => {
    const response = await api.delete(`/media/${id}/permanent`);
    return response.data;
};

export const setFavorite = async (id, isFavorite) => {
    const response = await api.patch(`/media/${id}/favorite`, { isFavorite });
    return response.data;
};

export const getFavorites = async (params) => {
    const response = await api.get('/media/favorites', { params });
    return response.data;
};

export const moveMedia = async (id, folderId) => {
    const response = await api.patch(`/media/${id}/folder`, { folderId });
    return response.data;
};
