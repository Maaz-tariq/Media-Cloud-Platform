import React, { useContext, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import MediaGrid from '../components/MediaGrid';
import UploadModal from '../components/UploadModal';
import RenameModal from '../components/RenameModal';
import ShareModal from '../components/ShareModal';
import SortDropdown from '../components/SortDropdown';
import FilterDropdown from '../components/FilterDropdown';
import Pagination from '../components/Pagination';
import { SkeletonGrid } from '../components/SkeletonGrid';
import { useMedia } from '../hooks/useMedia';
import DeleteConfirmModal from '../components/DeleteConfirmModal';
import { getDownloadUrl, setFavorite, moveMedia } from '../services/mediaService';
import FolderCard from '../components/FolderCard';
import FolderModal from '../components/FolderModal';
import { createFolder, deleteFolder, getFolder, getFolders, renameFolder, moveFolder } from '../services/folderService';
import MoveMediaModal from '../components/MoveMediaModal';
import MoveFolderModal from '../components/MoveFolderModal';

const Dashboard = () => {
    const { user, logout } = useContext(AuthContext);
    const navigate = useNavigate();
    const { folderId } = useParams();

    // Sidebar State
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    const [activeRenameItem, setActiveRenameItem] = useState(null);
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
    const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
    const [activeShareItem, setActiveShareItem] = useState(null);
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);
    const [folders, setFolders] = useState([]);
    const [currentFolder, setCurrentFolder] = useState(null);
    const [breadcrumbs, setBreadcrumbs] = useState([]);
    const [folderLoading, setFolderLoading] = useState(true);
    const [folderError, setFolderError] = useState(null);
    const [folderModal, setFolderModal] = useState(null);
    const [folderModalError, setFolderModalError] = useState(null);
    const [folderSaving, setFolderSaving] = useState(false);

    // Sprint 11C State
    const [activeMoveItem, setActiveMoveItem] = useState(null);
    const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
    const [isMoving, setIsMoving] = useState(false);
    const [moveError, setMoveError] = useState(null);

    // Sprint 11D State
    const [activeFolderMoveItem, setActiveFolderMoveItem] = useState(null);
    const [isMoveFolderModalOpen, setIsMoveFolderModalOpen] = useState(false);
    const [isMovingFolder, setIsMovingFolder] = useState(false);
    const [moveFolderError, setMoveFolderError] = useState(null);

    const {
    mediaList,
    loading, error, toast,
    search, setSearch,
    sort, setSort,
    type, setType,
    page, setPage,
    totalPages,
    showToast,
    handleDeleteTrigger,
    confirmDelete,
    cancelDelete,
    isDeleteModalOpen,
    deleteTarget,
    handleUploadSuccess,
    handleRenameSuccess,
    setMediaList,
    fetchMedia,
} = useMedia(folderId || null);

    const fetchFolderState = React.useCallback(async () => {
        setFolderLoading(true);
        setFolderError(null);
        try {
            let folder = null;
            let trail = [];
            if (folderId) {
                const current = await getFolder(folderId);
                folder = current.folder;
                trail = current.path || [];
            }
            const data = await getFolders(folderId || null);
            setCurrentFolder(folder);
            setBreadcrumbs(trail.concat(folder ? [folder] : []));
            setFolders(data.folders || []);
        } catch (requestError) {
            setFolderError(requestError.response?.data?.message || 'Unable to load this folder.');
        } finally {
            setFolderLoading(false);
        }
    }, [folderId]);

    React.useEffect(() => { fetchFolderState(); }, [fetchFolderState]);

    const handleSearchChange = (e) => {
        setSearch(e.target.value);
    };

    const handleSortChange = (newSort) => {
        setSort(newSort);
    };

    const handleTypeChange = (newType) => {
        setType(newType);
    };

    const handleLogout = () => {
        logout();
        navigate('/login');
    };



    const handleRenameTrigger = (mediaItem) => {
        setActiveRenameItem(mediaItem);
        setIsRenameModalOpen(true);
    };

    const handleShareTrigger = (mediaItem) => {
        setActiveShareItem(mediaItem);
        setIsShareModalOpen(true);
    };

    const handleMoveTrigger = (mediaItem) => {
        setActiveMoveItem(mediaItem);
        setIsMoveModalOpen(true);
        setMoveError(null);
    };

    const handleFolderMoveTrigger = (folderItem) => {
        setActiveFolderMoveItem(folderItem);
        setIsMoveFolderModalOpen(true);
        setMoveFolderError(null);
    };

    const handleDownloadTrigger = async (mediaItem) => {
        try {
            const { downloadUrl } = await getDownloadUrl(mediaItem._id);
            window.open(downloadUrl, '_blank');
            showToast("⬇️ Download started...");
        } catch (error) {
            console.error("Download failed:", error);
            alert("Failed to download file.");
        }
    };

    const handleFavoriteTrigger = async (mediaItem) => {
        try {
            const { media } = await setFavorite(mediaItem._id, !mediaItem.isFavorite);
            setMediaList((items) => items.map((item) => item._id === media._id ? media : item));
            showToast(media.isFavorite ? 'Added to Favorites.' : 'Removed from Favorites.');
        } catch (error) {
            showToast('Unable to update Favorites.');
        }
    };

    const submitFolderModal = async (name) => {
        if (!folderModal) return;
        setFolderSaving(true); setFolderModalError(null);
        try {
            if (folderModal.mode === 'create') await createFolder(name, folderId || null);
            if (folderModal.mode === 'rename') await renameFolder(folderModal.folder._id, name);
            if (folderModal.mode === 'delete') await deleteFolder(folderModal.folder._id);
            setFolderModal(null);
            showToast(folderModal.mode === 'delete' ? 'Folder deleted.' : folderModal.mode === 'rename' ? 'Folder renamed.' : 'Folder created.');
            await fetchFolderState();
        } catch (requestError) {
            setFolderModalError(requestError.response?.data?.message || 'Unable to save folder changes.');
        } finally { setFolderSaving(false); }
    };

    const handleMoveSubmit = async (destinationFolderId) => {
        if (!activeMoveItem) return;
        setIsMoving(true);
        setMoveError(null);
        try {
            await moveMedia(activeMoveItem._id, destinationFolderId);
            setIsMoveModalOpen(false);
            setActiveMoveItem(null);
            showToast("📁 File moved successfully!");
            if (String(destinationFolderId) !== String(folderId || null)) {
                if (mediaList.length === 1 && page > 1) setPage(p => p - 1);
                else fetchMedia();
            }
        } catch (err) {
            setMoveError(err.response?.data?.message || 'Unable to move file.');
        } finally {
            setIsMoving(false);
        }
    };

    const handleFolderMoveSubmit = async (destinationFolderId) => {
        if (!activeFolderMoveItem) return;
        setIsMovingFolder(true);
        setMoveFolderError(null);
        try {
            await moveFolder(activeFolderMoveItem._id, destinationFolderId);
            setIsMoveFolderModalOpen(false);
            setActiveFolderMoveItem(null);
            showToast("📁 Folder moved successfully!");

            if (String(destinationFolderId) !== String(folderId || null)) {
                await fetchFolderState();
            }
        } catch (err) {
            setMoveFolderError(err.response?.data?.message || 'Unable to move folder.');
        } finally {
            setIsMovingFolder(false);
        }
    };

    return (
        <div className="h-screen w-full flex bg-slate-50 text-gray-900 font-sans selection:bg-blue-200 overflow-hidden relative">
            {toast && (
                <div className="fixed top-6 right-6 bg-gray-900 text-white px-6 py-3 rounded-full shadow-lg z-50 font-bold animate-bounce text-sm">
                    {toast}
                </div>
            )}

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
                        <button
                            onClick={() => {
                                setIsUploadModalOpen(true);
                                if (window.innerWidth < 768) setIsSidebarOpen(false);
                            }}
                            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gray-900 text-white font-bold rounded-xl shadow-md hover:bg-gray-800 transition-colors transform hover:-translate-y-0.5"
                        >
                            <span className="text-lg">+</span> Upload File
                        </button>

                        <nav className="flex flex-col gap-1">
                            <button
                                onClick={() => { navigate('/dashboard'); if (window.innerWidth < 768) setIsSidebarOpen(false); }}
                                className="flex items-center gap-3 px-4 py-2.5 bg-blue-50 text-blue-600 font-bold rounded-xl text-left text-sm w-full"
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

            {/* RIGHT VIEWPANE */}
            <div className="flex-1 h-full flex flex-col overflow-hidden w-full transition-all duration-300">
                <header className="w-full bg-white min-h-[4rem] md:h-16 px-4 md:px-8 border-b border-gray-100 flex flex-col md:flex-row items-center justify-between py-3 md:py-0 gap-3 flex-shrink-0 shadow-sm">
                    <div className="flex items-center gap-4 w-full md:flex-1 md:max-w-2xl">
                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => setIsSidebarOpen(true)}
                                className="p-2 text-gray-700 hover:bg-gray-100 rounded-xl flex-shrink-0"
                            >
                                ☰
                            </button>
                            {!isSidebarOpen && (
                                <span className="hidden md:block text-black font-extrabold text-xl tracking-tight mr-2 whitespace-nowrap animate-fade-in">
                                    Media Cloud
                                </span>
                            )}
                        </div>

                        <div className="flex-1 max-w-2xl w-full mx-auto md:ml-8 md:mr-8 relative group">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                            <span className="text-gray-400 group-focus-within:text-blue-500 transition-colors">🔍</span>
                        </div>
                        <form onSubmit={(e) => {
                            e.preventDefault();
                            const val = e.target.elements.q.value;
                            if (val.trim()) {
                                navigate(`/dashboard/search?q=${encodeURIComponent(val.trim())}`);
                            }
                        }}>
                            <input
                                name="q"
                                type="text"
                                placeholder="Search globally (Press Enter)..."
                                className="w-full px-10 py-2.5 rounded-2xl bg-slate-50 border border-gray-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-medium text-sm transition-all shadow-sm"
                            />
                        </form>
                    </div>

                    </div>

                    <div className="flex items-center gap-3 text-sm w-full md:w-auto justify-end">
                        <FilterDropdown value={type} onChange={handleTypeChange} />
                        <SortDropdown value={sort} onChange={handleSortChange} />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto px-4 md:px-8 py-6 w-full">
                    <div className="w-full">
                        <div className="flex items-center justify-between mb-4 gap-4">
                            <div className="min-w-0">
                                <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-2 overflow-x-auto text-sm font-semibold text-gray-500">
                                    <button onClick={() => navigate('/dashboard')} className={!folderId ? 'text-gray-900' : 'hover:text-blue-700'}>My Files</button>
                                    {breadcrumbs.map((folder, index) => <React.Fragment key={folder._id}><span>/</span><button onClick={() => index === breadcrumbs.length - 1 ? undefined : navigate(`/dashboard/folder/${folder._id}`)} aria-current={index === breadcrumbs.length - 1 ? 'page' : undefined} className={`max-w-40 truncate ${index === breadcrumbs.length - 1 ? 'text-gray-900' : 'hover:text-blue-700'}`}>{folder.name}</button></React.Fragment>)}
                                </nav>
                                <h3 className="text-lg font-extrabold text-gray-900 tracking-tight">{currentFolder ? currentFolder.name : 'Your Files'}</h3>
                            </div>
                            <button onClick={() => { setFolderModal({ mode: 'create' }); setFolderModalError(null); }} className="shrink-0 rounded-xl bg-gray-900 px-4 py-2 text-sm font-bold text-white hover:bg-gray-800">New Folder</button>
                        </div>

                        {folderLoading && <p role="status" className="mb-4 text-sm font-semibold text-gray-500">Loading folders...</p>}
                        {folderError && <div role="alert" className="mb-4 rounded-2xl border border-red-100 bg-red-50 p-5 text-red-700"><p className="font-bold">{folderError}</p><div className="mt-3 flex gap-3"><button onClick={fetchFolderState} className="rounded-xl bg-red-600 px-3 py-2 text-sm font-bold text-white">Retry</button>{folderId && <button onClick={() => navigate('/dashboard')} className="rounded-xl bg-white px-3 py-2 text-sm font-bold text-red-700">Back to My Files</button>}</div></div>}
                        {!folderLoading && !folderError && folders.length > 0 && <section aria-label="Folders" className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">{folders.map((folder) => <FolderCard key={folder._id} folder={folder} onOpen={(item) => navigate(`/dashboard/folder/${item._id}`)} onRename={(item) => { setFolderModal({ mode: 'rename', folder: item }); setFolderModalError(null); }} onDelete={(item) => { setFolderModal({ mode: 'delete', folder: item }); setFolderModalError(null); }} onMove={(item) => handleFolderMoveTrigger(item)} />)}</section>}

                        {loading && !folderError && <SkeletonGrid count={8} />}

                        {error && <div className="bg-red-50 text-red-600 p-6 rounded-2xl text-center font-bold border border-red-100 mb-8">{error}</div>}

                        {!loading && !folderLoading && !error && !folderError && mediaList.length === 0 && folders.length === 0 && (
                            <div className="text-center bg-white p-20 rounded-2xl border border-gray-100 shadow-sm mt-4">
                                <span className="text-6xl mb-4 block">👻</span>
                                <h3 className="text-xl font-bold text-gray-900 mb-1">No files or folders here yet</h3>
                                <p className="text-gray-500 text-sm font-medium">Create a folder or upload a file to get started.</p>
                            </div>
                        )}

                        {!loading && !error && mediaList.length > 0 && (
                            <div className="pb-12">
                                <MediaGrid
                                    media={mediaList}
                                    onRenameTrigger={handleRenameTrigger}
                                    onDeleteTrigger={handleDeleteTrigger}
                                    onShareTrigger={handleShareTrigger}
                                    onDownloadTrigger={handleDownloadTrigger}
                                    onFavoriteTrigger={handleFavoriteTrigger}
                                    onMoveTrigger={handleMoveTrigger}
                                />
                                <Pagination
                                    currentPage={page}
                                    totalPages={totalPages}
                                    onPageChange={setPage}
                                />
                            </div>
                        )}
                    </div>
                </main>
            </div>

            <UploadModal isOpen={isUploadModalOpen} onClose={() => setIsUploadModalOpen(false)} onUploadSuccess={handleUploadSuccess} />
            <RenameModal isOpen={isRenameModalOpen} onClose={() => { setIsRenameModalOpen(false); setActiveRenameItem(null); }} mediaItem={activeRenameItem} onRenameSuccess={handleRenameSuccess} />
            <ShareModal isOpen={isShareModalOpen} onClose={() => { setIsShareModalOpen(false); setActiveShareItem(null); }} mediaItem={activeShareItem} />
            <DeleteConfirmModal isOpen={isDeleteModalOpen}  mediaItem={deleteTarget}  onConfirm={confirmDelete}  onCancel={cancelDelete} />
            <FolderModal isOpen={Boolean(folderModal)} mode={folderModal?.mode} folder={folderModal?.folder} onClose={() => setFolderModal(null)} onSubmit={submitFolderModal} busy={folderSaving} error={folderModalError} />
            <MoveMediaModal isOpen={isMoveModalOpen} onClose={() => { setIsMoveModalOpen(false); setActiveMoveItem(null); }} media={activeMoveItem} onMove={handleMoveSubmit} busy={isMoving} error={moveError} />
            <MoveFolderModal isOpen={isMoveFolderModalOpen} onClose={() => { setIsMoveFolderModalOpen(false); setActiveFolderMoveItem(null); }} folderToMove={activeFolderMoveItem} onMove={handleFolderMoveSubmit} busy={isMovingFolder} error={moveFolderError} />
        </div>
    );
};

export default Dashboard;
