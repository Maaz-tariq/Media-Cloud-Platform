import { useEffect, useState } from 'react';
import { getFolders } from '../services/folderService';

const MoveFolderModal = ({ isOpen, folderToMove, onClose, onMove, busy, error }) => {
    const [path, setPath] = useState([]);
    const [folders, setFolders] = useState([]);
    const [loading, setLoading] = useState(false);
    const [loadError, setLoadError] = useState(null);
    const destination = path.length ? path[path.length - 1] : null;
    const currentFolderId = folderToMove?.parentFolder ? String(folderToMove.parentFolder) : null;
    const isCurrentDestination = currentFolderId === (destination ? String(destination._id) : null);
    const isSelf = destination ? String(destination._id) === String(folderToMove?._id) : false;

    useEffect(() => {
        if (isOpen) setPath([]);
    }, [isOpen, folderToMove?._id]);

    useEffect(() => {
        if (!isOpen) return;
        let active = true;
        const load = async () => {
            setLoading(true); setLoadError(null);
            try {
                const data = await getFolders(destination?._id);
                if (active) setFolders(data.folders || []);
            } catch (requestError) {
                if (active) setLoadError(requestError.response?.data?.message || 'Unable to load folders.');
            } finally { if (active) setLoading(false); }
        };
        load();
        return () => { active = false; };
    }, [isOpen, destination?._id]);

    if (!isOpen || !folderToMove) return null;
    return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4" role="dialog" aria-modal="true" aria-labelledby="move-folder-title">
        <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-2xl bg-white p-6 shadow-xl">
            <h2 id="move-folder-title" className="text-lg font-extrabold text-gray-900">Move “{folderToMove.name}”</h2>
            <nav aria-label="Move destination" className="mt-3 flex gap-2 overflow-x-auto text-sm font-semibold text-gray-600">
                <button onClick={() => setPath([])} className={!destination ? 'text-gray-900' : 'hover:text-blue-700'}>My Files</button>
                {path.map((folder, index) => <span key={folder._id} className="flex shrink-0 items-center gap-2"><span>/</span><button onClick={() => setPath(path.slice(0, index + 1))} aria-current={index === path.length - 1 ? 'page' : undefined} className={`max-w-32 truncate ${index === path.length - 1 ? 'text-gray-900' : 'hover:text-blue-700'}`}>{folder.name}</button></span>)}
            </nav>
            <p className="mt-4 text-sm font-medium text-gray-600">Destination: <span className="font-bold text-gray-900">{destination ? destination.name : 'My Files'}</span></p>
            <div className="mt-4 min-h-32 overflow-y-auto rounded-xl border border-gray-200 p-2">
                {loading && <p role="status" className="p-3 text-sm font-semibold text-gray-500">Loading folders...</p>}
                {loadError && <p role="alert" className="p-3 text-sm font-semibold text-red-600">{loadError}</p>}
                {!loading && !loadError && folders.length === 0 && <p className="p-3 text-sm text-gray-500">No subfolders here.</p>}
                {!loading && !loadError && folders.map((folder) => {
                    // Disable selection of the folder itself in the UI
                    const isDisabled = String(folder._id) === String(folderToMove._id);
                    return <button key={folder._id} onClick={() => !isDisabled && setPath([...path, folder])} disabled={isDisabled} className={`block w-full truncate rounded-lg px-3 py-2 text-left text-sm font-bold ${isDisabled ? 'text-gray-300 cursor-not-allowed' : 'text-gray-800 hover:bg-gray-50'}`} aria-label={`Open destination folder ${folder.name}`}>{folder.name}</button>;
                })}
            </div>
            {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-600">{error}</p>}
            {isCurrentDestination && <p className="mt-3 text-sm font-semibold text-gray-500">This folder is already in this location.</p>}
            {isSelf && <p className="mt-3 text-sm font-semibold text-red-500">Cannot move a folder into itself.</p>}
            <div className="mt-6 flex justify-end gap-3"><button onClick={onClose} disabled={busy} className="rounded-xl bg-gray-100 px-4 py-2 text-sm font-bold text-gray-700 disabled:opacity-50">Cancel</button><button onClick={() => onMove(destination?._id || null)} disabled={busy || isCurrentDestination || isSelf} className="rounded-xl bg-gray-900 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busy ? 'Moving...' : 'Move Here'}</button></div>
        </div>
    </div>;
};

export default MoveFolderModal;
