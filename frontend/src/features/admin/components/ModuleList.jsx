import ModuleCard from "./ModuleCard";
import { Plus } from "lucide-react";

const ModuleList = ({
    modules = [],
    darkMode = false,
    onAddModule,
    onAdd,
    onEditModule,
    onEdit,
    onDeleteModule,
    onDelete,
}) => {
    const handleAdd = onAddModule || onAdd;
    const handleEdit = onEditModule || onEdit;
    const handleDelete = onDeleteModule || onDelete;

    return (
        <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between">
                <h2 className={`text-xl font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
                    Training Modules
                </h2>

                <button
                    onClick={handleAdd}
                    className="flex items-center gap-2 px-4 py-2 rounded-full bg-orange-500 text-white text-sm font-medium hover:bg-orange-600 transition cursor-pointer"
                >
                    <Plus size={16} />
                    Add Module
                </button>
            </div>

            {/* Empty State */}
            {modules.length === 0 ? (
                <div className={`border border-dashed rounded-xl p-8 text-center ${
                    darkMode ? "bg-[#1E1E1E] border-[#383838]" : "bg-white border-slate-300"
                }`}>
                    <p className={`text-sm ${darkMode ? "text-gray-400" : "text-slate-500"}`}>
                        No modules added yet.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4">
                    {modules.map((module) => (
                        <ModuleCard
                            key={module.id}
                            module={module}
                            darkMode={darkMode}
                            onEdit={handleEdit}
                            onDelete={handleDelete}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

export default ModuleList;
