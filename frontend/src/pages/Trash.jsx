import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { getTrash, restoreMedia, permanentlyDeleteMedia } from '../services/mediaService';
import { SkeletonGrid } from '../components/SkeletonGrid';
import Pagination from '../components/Pagination';

const formatSize = (bytes) => {
    if (!bytes) return '0 Bytes';
    const units = ['Bytes', 'KB', 'MB', 'GB'];
    const index = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${parseFloat((bytes / Math.pow(1024, index)).toFixed(2))} ${units[index]}`;
};

const formatDeletedDate = (value) => {
    if (!value) return 'Deleted recently';
    const date = new Date(value);
    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const startOfDeletedDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const daysAgo = Math.round((startOfToday - startOfDeletedDay) / 86400000);
    if (daysAgo === 0) return 'Deleted today';
    if (daysAgo === 1) return 'Deleted yesterday';
    if (daysAgo > 1 && daysAgo < 7) return `Deleted ${daysAgo} days ago`;
    return `Deleted ${date.toLocaleDateString()}`;
};

const Trash = () => {
    const navigate = useNavigate();
    const [mediaList, setMediaList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalResults, setTotalResults] = useState(0);
    const [toast, setToast] = useState(null);
    const [pendingId, setPendingId] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const toastTimerRef = useRef(null);

    const showToast = useCallback((message) => {
        setToast(message);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setToast(null), 3000);
    }, []);

    const fetchTrash = useCallback(async (requestedPage = page) => {
        setLoading(true);
        setError(null);
        try {
            const data = await getTrash({ page: requestedPage });
            setMediaList(data.media || []);
            setTotalPages(data.totalPages || 1);
            setTotalResults(data.totalResults || 0);
            if ((data.currentPage || requestedPage) !== page) setPage(data.currentPage || requestedPage);
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Unable to load Trash. Please try again.');
        } finally {
            setLoading(false);
        }
    }, [page]);

    useEffect(() => { fetchTrash(); }, [fetchTrash]);
    useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

    const refreshAfterMutation = async () => {
        if (mediaList.length === 1 && page > 1) {
            setPage(page - 1);
            return;
        }
        await fetchTrash(page);
    };

    const handleRestore = async (item) => {
        setPendingId(item._id);
        setError(null);
        try {
            await restoreMedia(item._id);
            showToast('File restored successfully.');
            await refreshAfterMutation();
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Unable to restore this file.');
        } finally {
            setPendingId(null);
        }
    };

    const handlePermanentDelete = async () => {
        const item = deleteTarget;
        if (!item) return;
        setPendingId(item._id);
        setError(null);
        try {
            await permanentlyDeleteMedia(item._id);
            setDeleteTarget(null);
            showToast('File permanently deleted.');
            await refreshAfterMutation();
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Unable to permanently delete this file.');
        } finally {
            setPendingId(null);
        }
    };

    return (
        <div className="h-screen w-full flex bg-slate-50 text-gray-900 font-sans overflow-hidden">
            <aside className="hidden md:flex w-64 bg-white border-r border-gray-100 flex-col flex-shrink-0 shadow-sm">
                <div className="px-6 py-5 border-b border-gray-50"><span className="text-black font-extrabold text-xl tracking-tight">Media Cloud</span></div>
                <nav className="p-4 flex flex-col gap-1">
                    <button onClick={() => navigate('/dashboard')} className="px-4 py-2.5 text-gray-600 hover:bg-gray-50 font-semibold rounded-xl text-left text-sm">All Files</button>
                    <button onClick={() => navigate('/dashboard/favorites')} className="px-4 py-2.5 text-gray-600 hover:bg-gray-50 font-semibold rounded-xl text-left text-sm">Favorites</button>
                    <button aria-current="page" className="px-4 py-2.5 bg-red-50 text-red-600 font-bold rounded-xl text-left text-sm">Trash</button>
                </nav>
            </aside>
            <div className="flex-1 h-full flex flex-col overflow-hidden">
                <header className="w-full bg-white min-h-16 px-4 md:px-8 py-3 border-b border-gray-100 flex items-center gap-4 flex-shrink-0 shadow-sm">
                    <button onClick={() => navigate('/dashboard')} aria-label="Back to all files" className="p-2 text-gray-500 hover:bg-gray-100 rounded-xl md:hidden">Back</button>
                    <div><h1 className="text-lg font-extrabold text-gray-900 tracking-tight">Trash</h1><p className="text-xs text-gray-500 font-medium">Files in Trash can be restored or permanently deleted.</p></div>
                </header>
                <main className="flex-1 overflow-y-auto px-4 md:px-8 py-6">
                    {toast && <div role="status" className="mb-4 bg-green-50 text-green-700 p-4 rounded-xl font-semibold border border-green-100">{toast}</div>}
                    {!loading && !error && <p className="text-sm text-gray-500 font-semibold mb-4">{totalResults} {totalResults === 1 ? 'item' : 'items'} in Trash</p>}
                    {loading && <SkeletonGrid count={8} />}
                    {error && <div role="alert" className="bg-red-50 text-red-700 p-6 rounded-2xl text-center font-bold border border-red-100"><p>{error}</p><button onClick={() => fetchTrash()} className="mt-4 px-4 py-2 rounded-xl bg-red-600 text-white text-sm hover:bg-red-700">Retry</button></div>}
                    {!loading && !error && mediaList.length === 0 && <div className="text-center bg-white p-12 md:p-20 rounded-2xl border border-gray-100 shadow-sm mt-4"><h2 className="text-xl font-bold text-gray-900 mb-1">Trash is empty</h2><p className="text-gray-500 text-sm font-medium">Files you move to Trash will appear here.</p></div>}
                    {!loading && !error && mediaList.length > 0 && <div className="pb-12"><div className="flex flex-col gap-3">
                        {mediaList.map((item) => <article key={item._id} className="flex flex-col sm:flex-row sm:items-center gap-4 bg-white rounded-2xl px-5 py-4 border border-gray-100 shadow-sm">
                            <div className="flex-1 min-w-0"><p className="font-bold text-gray-900 truncate" title={item.fileName}>{item.fileName}</p><p className="text-xs text-gray-500 font-medium mt-0.5">{formatSize(item.fileSize)} · {item.mediaType} · {formatDeletedDate(item.deletedAt)}</p></div>
                            <div className="flex gap-2 flex-shrink-0"><button onClick={() => handleRestore(item)} disabled={pendingId !== null} className="px-3 py-2 rounded-xl font-bold text-sm text-blue-700 bg-blue-50 hover:bg-blue-100 disabled:opacity-50">{pendingId === item._id ? 'Restoring...' : 'Restore'}</button><button onClick={() => setDeleteTarget(item)} disabled={pendingId !== null} className="px-3 py-2 rounded-xl font-bold text-sm text-white bg-red-600 hover:bg-red-700 disabled:opacity-50">Delete Forever</button></div>
                        </article>)}
                    </div><Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} /></div>}
                </main>
            </div>
            {deleteTarget && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4" role="dialog" aria-modal="true" aria-labelledby="delete-forever-title"><div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"><h2 id="delete-forever-title" className="text-lg font-extrabold text-gray-900 mb-2">Delete Forever?</h2><p className="text-sm text-gray-600 font-medium mb-6">“{deleteTarget.fileName}” will be permanently deleted and cannot be restored.</p><div className="flex justify-end gap-3"><button onClick={() => setDeleteTarget(null)} disabled={pendingId !== null} className="px-4 py-2 rounded-xl font-bold text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 disabled:opacity-50">Cancel</button><button onClick={handlePermanentDelete} disabled={pendingId !== null} className="px-4 py-2 rounded-xl font-bold text-sm text-white bg-red-600 hover:bg-red-700 disabled:opacity-50">{pendingId ? 'Deleting...' : 'Delete Forever'}</button></div></div></div>}
        </div>
    );
};

export default Trash;
