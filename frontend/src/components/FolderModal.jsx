import { useEffect, useState } from 'react';

const FolderModal = ({ mode, folder, isOpen, onClose, onSubmit, busy, error }) => {
    const [name, setName] = useState('');
    useEffect(() => { if (isOpen) setName(folder?.name || ''); }, [isOpen, folder]);
    if (!isOpen) return null;
    const deleting = mode === 'delete';
    return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4" role="dialog" aria-modal="true" aria-labelledby="folder-modal-title">
        <form onSubmit={(event) => { event.preventDefault(); onSubmit(name); }} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h2 id="folder-modal-title" className="mb-2 text-lg font-extrabold text-gray-900">{deleting ? 'Delete Folder?' : mode === 'rename' ? 'Rename Folder' : 'Create Folder'}</h2>
            {deleting ? <p className="mb-6 text-sm text-gray-600">Delete “{folder?.name}”? Only empty folders can be deleted.</p> : <><label className="mb-1 block text-sm font-bold text-gray-700" htmlFor="folder-name">Folder name</label><input id="folder-name" autoFocus value={name} onChange={(event) => setName(event.target.value)} maxLength="120" className="mb-3 w-full rounded-xl border border-gray-300 px-3 py-2" /></>}
            {error && <p role="alert" className="mb-3 text-sm font-semibold text-red-600">{error}</p>}
            <div className="flex justify-end gap-3"><button type="button" onClick={onClose} disabled={busy} className="rounded-xl bg-gray-100 px-4 py-2 text-sm font-bold text-gray-700">Cancel</button><button type="submit" disabled={busy} className={`rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${deleting ? 'bg-red-600' : 'bg-gray-900'}`}>{busy ? 'Saving...' : deleting ? 'Delete Folder' : mode === 'rename' ? 'Rename' : 'Create'}</button></div>
        </form>
    </div>;
};

export default FolderModal;
