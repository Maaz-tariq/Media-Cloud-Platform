const FolderCard = ({ folder, onOpen, onRename, onDelete, onMove }) => (
    <article className="flex items-center gap-3 rounded-2xl border border-gray-100 bg-white px-4 py-3 shadow-sm">
        <button onClick={() => onOpen(folder)} aria-label={`Open folder ${folder.name}`} className="min-w-0 flex-1 text-left hover:text-blue-700">
            <p className="truncate font-bold text-gray-900">{folder.name}</p>
            <p className="text-xs font-medium text-gray-500">Folder</p>
        </button>
        <div className="flex shrink-0 gap-2">
            {onMove && <button onClick={() => onMove(folder)} aria-label={`Move folder ${folder.name}`} className="rounded-lg bg-gray-100 px-2 py-1 text-xs font-bold text-gray-700 hover:bg-gray-200">Move</button>}
            <button onClick={() => onRename(folder)} aria-label={`Rename folder ${folder.name}`} className="rounded-lg bg-gray-100 px-2 py-1 text-xs font-bold text-gray-700 hover:bg-gray-200">Rename</button>
            <button onClick={() => onDelete(folder)} aria-label={`Delete folder ${folder.name}`} className="rounded-lg bg-red-50 px-2 py-1 text-xs font-bold text-red-700 hover:bg-red-100">Delete</button>
        </div>
    </article>
);

export default FolderCard;
