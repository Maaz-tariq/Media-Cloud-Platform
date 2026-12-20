import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MediaGrid from '../components/MediaGrid';
import Pagination from '../components/Pagination';
import { SkeletonGrid } from '../components/SkeletonGrid';
import { getFavorites, setFavorite } from '../services/mediaService';

const Favorites = () => {
    const navigate = useNavigate();
    const [media, setMedia] = useState([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalResults, setTotalResults] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [toast, setToast] = useState(null);
    const toastTimer = useRef(null);

    const fetchFavorites = useCallback(async (requestedPage = page) => {
        setLoading(true); setError(null);
        try {
            const data = await getFavorites({ page: requestedPage });
            setMedia(data.media || []); setTotalPages(data.totalPages || 1); setTotalResults(data.totalResults || 0);
            if ((data.currentPage || requestedPage) !== page) setPage(data.currentPage || requestedPage);
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Unable to load Favorites. Please try again.');
        } finally { setLoading(false); }
    }, [page]);

    useEffect(() => { fetchFavorites(); }, [fetchFavorites]);
    useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);
    const showToast = (message) => { setToast(message); if (toastTimer.current) clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(null), 3000); };

    const handleFavorite = async (item) => {
        try {
            await setFavorite(item._id, false);
            showToast('Removed from Favorites.');
            if (media.length === 1 && page > 1) setPage(page - 1);
            else await fetchFavorites(page);
        } catch (requestError) { setError(requestError.response?.data?.message || 'Unable to update Favorites.'); }
    };

    return <div className="h-screen w-full flex bg-slate-50 text-gray-900 font-sans overflow-hidden">
        <aside className="hidden md:flex w-64 bg-white border-r border-gray-100 flex-col flex-shrink-0 shadow-sm"><div className="px-6 py-5 border-b border-gray-50"><span className="text-black font-extrabold text-xl">Media Cloud</span></div><nav className="p-4 flex flex-col gap-1"><button onClick={() => navigate('/dashboard')} className="px-4 py-2.5 text-gray-600 hover:bg-gray-50 font-semibold rounded-xl text-left text-sm">All Files</button><button aria-current="page" className="px-4 py-2.5 bg-amber-50 text-amber-700 font-bold rounded-xl text-left text-sm">Favorites</button><button onClick={() => navigate('/dashboard/trash')} className="px-4 py-2.5 text-gray-600 hover:bg-gray-50 font-semibold rounded-xl text-left text-sm">Trash</button></nav></aside>
        <div className="flex-1 h-full flex flex-col overflow-hidden"><header className="w-full bg-white min-h-16 px-4 md:px-8 py-3 border-b border-gray-100 flex items-center gap-4"><button onClick={() => navigate('/dashboard')} aria-label="Back to all files" className="p-2 text-gray-500 hover:bg-gray-100 rounded-xl md:hidden">Back</button><div><h1 className="text-lg font-extrabold">Favorites</h1><p className="text-xs text-gray-500 font-medium">Quick access to media you have marked as favorite.</p></div></header><main className="flex-1 overflow-y-auto px-4 md:px-8 py-6">{toast && <div role="status" className="mb-4 bg-green-50 text-green-700 p-4 rounded-xl font-semibold">{toast}</div>}{!loading && !error && <p className="text-sm text-gray-500 font-semibold">{totalResults} {totalResults === 1 ? 'favorite' : 'favorites'}</p>}{loading && <SkeletonGrid count={8} />}{error && <div role="alert" className="bg-red-50 text-red-700 p-6 rounded-2xl text-center font-bold"><p>{error}</p><button onClick={() => fetchFavorites()} className="mt-4 px-4 py-2 rounded-xl bg-red-600 text-white text-sm">Retry</button></div>}{!loading && !error && media.length === 0 && <div className="text-center bg-white p-12 md:p-20 rounded-2xl border border-gray-100 shadow-sm mt-4"><h2 className="text-xl font-bold mb-1">No favorites yet</h2><p className="text-gray-500 text-sm font-medium">Use a file's actions menu to add it to Favorites.</p></div>}{!loading && !error && media.length > 0 && <><MediaGrid media={media} onFavoriteTrigger={handleFavorite} /><Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} /></>}</main></div>
    </div>;
};

export default Favorites;
