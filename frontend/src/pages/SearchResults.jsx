import React, { useState, useEffect, useContext } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import FileCard from '../components/FileCard';
import FolderCard from '../components/FolderCard';
import { SkeletonGrid } from '../components/SkeletonGrid';
import { getDownloadUrl } from '../services/mediaService';

const SearchResults = () => {
    const { user, logout } = useContext(AuthContext);
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const query = searchParams.get('q') || '';

    const [searchInput, setSearchInput] = useState(query);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [folders, setFolders] = useState([]);
    const [media, setMedia] = useState([]);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    useEffect(() => {
        setSearchInput(query);
        if (!query.trim()) {
            setFolders([]);
            setMedia([]);
            return;
        }

        const fetchResults = async () => {
            setLoading(true);
            setError(null);
            try {
                const token = localStorage.getItem('token');
                const res = await axios.get(`http://localhost:5000/api/search?q=${encodeURIComponent(query)}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setFolders(res.data.folders || []);
                setMedia(res.data.media || []);
            } catch (err) {
                console.error("Search failed:", err);
                setError("Failed to fetch search results.");
            } finally {
                setLoading(false);
            }
        };

        fetchResults();
    }, [query]);

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        if (searchInput.trim()) {
            setSearchParams({ q: searchInput.trim() });
        }
    };

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    const handleDownloadTrigger = async (mediaItem) => {
        try {
            const { downloadUrl } = await getDownloadUrl(mediaItem._id);
            window.open(downloadUrl, '_blank');
        } catch (error) {
            console.error("Download failed:", error);
            alert("Failed to download file.");
        }
    };

    return (
        <div className="h-screen w-full flex bg-slate-50 text-gray-900 font-sans selection:bg-blue-200 overflow-hidden relative">
            {/* MOBILE ONLY OVERLAY */}
            {isSidebarOpen && (
                <div
                    className="fixed inset-0 bg-black/40 z-30 md:hidden transition-opacity duration-300"
                    onClick={() => setIsSidebarOpen(false)}
                />
            )}

            {/* DYNAMIC SIDEBAR */}
            <aside className={`
                fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-gray-100 flex flex-col justify-between flex-shrink-0 shadow-sm transition-all duration-300 ease-in-out
                md:relative md:transform-none
                ${isSidebarOpen ? 'translate-x-0 md:w-64 md:opacity-100' : '-translate-x-full md:w-0 md:opacity-0 md:pointer-events-none md:border-r-0'}
            `}>
                <div>
                    <div className="px-6 py-5 border-b border-gray-50 flex items-center justify-between">
                        <span
                            onClick={() => setIsSidebarOpen(false)}
                            className="text-black font-extrabold text-xl tracking-tight cursor-pointer hover:opacity-70 transition-opacity"
                        >
                            Media Cloud
                        </span>
                        <button
                            onClick={() => setIsSidebarOpen(false)}
                            className="md:hidden p-1 text-gray-500 hover:bg-gray-100 rounded-lg"
                        >
                            ✕
                        </button>
                    </div>

                    <div className="p-4 flex flex-col gap-6">
                        <nav className="flex flex-col gap-1">
                            <button
                                onClick={() => { navigate('/dashboard'); if (window.innerWidth < 768) setIsSidebarOpen(false); }}
                                className="flex items-center gap-3 px-4 py-2.5 text-gray-600 hover:bg-gray-50 font-bold rounded-xl text-left text-sm w-full"
                            >
                                <span>📂</span> All Files
                            </button>
                            <button
                                onClick={() => { navigate('/dashboard/favorites'); if (window.innerWidth < 768) setIsSidebarOpen(false); }}
                                className="flex items-center gap-3 px-4 py-2.5 text-gray-600 hover:bg-gray-50 font-semibold rounded-xl text-left text-sm w-full"
                            >
                                Favorites
                            </button>
                            <button
                                onClick={() => { navigate('/dashboard/trash'); if (window.innerWidth < 768) setIsSidebarOpen(false); }}
                                className="flex items-center gap-3 px-4 py-2.5 text-gray-600 hover:bg-gray-50 font-semibold rounded-xl text-left text-sm w-full"
                            >
                                <span>🗑️</span> Trash
                            </button>
                        </nav>
                    </div>
                </div>

                <div className="p-4 border-t border-gray-50 bg-gray-50/50 flex flex-col gap-2">
                    <div className="px-2">
                        <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Logged in as</p>
                        <p className="text-sm text-gray-700 font-bold truncate">{user?.name}</p>
                    </div>
                    <button
                        onClick={handleLogout}
                        className="w-full text-center px-4 py-2 bg-red-800 border border-gray-200 text-white text-xs font-bold rounded-lg hover:bg-red-800 transition-all shadow-sm transform hover:-translate-y-0.5"
                    >
                        Logout
                    </button>
                </div>
            </aside>

            {/* MAIN CONTENT AREA */}
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden h-screen bg-white md:rounded-l-3xl md:shadow-[-10px_0_30px_-15px_rgba(0,0,0,0.1)] transition-all duration-300">
                {/* HEADER */}
                <header className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 px-4 md:px-8 py-5 border-b border-gray-100 bg-white/80 backdrop-blur-md sticky top-0 z-10">
                    <div className="flex items-center gap-3 w-full md:w-auto">
                        <button
                            onClick={() => setIsSidebarOpen(true)}
                            className="md:hidden p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                        >
                            ☰
                        </button>
                        <div className="hidden md:flex flex-col">
                            <h2 className="text-xl font-bold text-gray-900 tracking-tight">Search Results</h2>
                        </div>
                    </div>

                    <div className="flex-1 max-w-2xl w-full mx-auto md:ml-8 md:mr-8 relative group">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                            <span className="text-gray-400 group-focus-within:text-blue-500 transition-colors">🔍</span>
                        </div>
                        <form onSubmit={handleSearchSubmit}>
                            <input
                                type="text"
                                placeholder="Search globally..."
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                className="w-full px-10 py-2.5 rounded-2xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-medium text-sm transition-all shadow-sm"
                            />
                        </form>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto px-4 md:px-8 py-6 w-full">
                    <div className="w-full">
                        <div className="flex items-center justify-between mb-4 gap-4">
                            <h3 className="text-2xl font-black text-gray-900 tracking-tight">
                                Results for "{query}"
                            </h3>
                        </div>

                        {error && (
                            <div className="w-full p-4 mb-6 bg-red-50 text-red-600 rounded-xl border border-red-100 font-medium text-sm flex items-center gap-2">
                                <span>⚠️</span> {error}
                            </div>
                        )}

                        {loading ? (
                            <SkeletonGrid />
                        ) : (
                            <>
                                {folders.length === 0 && media.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
                                        <div className="w-24 h-24 bg-gray-50 rounded-full flex items-center justify-center mb-6 shadow-inner">
                                            <span className="text-4xl opacity-50">🔍</span>
                                        </div>
                                        <h3 className="text-xl font-bold text-gray-900 mb-2">No results found</h3>
                                        <p className="text-gray-500 max-w-sm mx-auto font-medium">
                                            We couldn't find any folders or files matching "{query}".
                                        </p>
                                    </div>
                                ) : (
                                    <div className="flex flex-col gap-8">
                                        {folders.length > 0 && (
                                            <div>
                                                <h4 className="text-lg font-bold text-gray-800 mb-4 border-b pb-2">Folders</h4>
                                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                                                    {folders.map(folder => (
                                                        <FolderCard
                                                            key={folder._id}
                                                            folder={folder}
                                                            onClick={() => navigate(`/dashboard/folder/${folder._id}`)}
                                                            onRename={() => {}}
                                                            onDelete={() => {}}
                                                            onMove={() => {}}
                                                        />
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {media.length > 0 && (
                                            <div>
                                                <h4 className="text-lg font-bold text-gray-800 mb-4 border-b pb-2">Files</h4>
                                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
                                                    {media.map((item) => (
                                                        <FileCard
                                                            key={item._id}
                                                            mediaItem={item}
                                                            onDelete={() => {}}
                                                            onRename={() => {}}
                                                            onFavorite={() => {}}
                                                            onShare={() => {}}
                                                            onMove={() => {}}
                                                            onDownload={() => handleDownloadTrigger(item)}
                                                        />
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
};

export default SearchResults;
