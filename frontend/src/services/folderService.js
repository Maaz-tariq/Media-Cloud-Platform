import api from '../api/axios';

export const getFolders = async (parentFolder) => {
    const response = await api.get('/folders', { params: parentFolder ? { parentFolder } : {} });
    return response.data;
};

export const getFolder = async (id) => (await api.get(`/folders/${id}`)).data;
export const createFolder = async (name, parentFolder = null) => (await api.post('/folders', { name, parentFolder })).data;
export const renameFolder = async (id, name) => (await api.patch(`/folders/${id}`, { name })).data;
export const moveFolder = async (id, parentFolder) => (await api.patch(`/folders/${id}/move`, { parentFolder })).data;
export const deleteFolder = async (id) => (await api.delete(`/folders/${id}`)).data;
