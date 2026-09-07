import { DriveRow } from './DriveRow';

export const DrivesTable = ({ drives, onView, onEdit, onViewCandidates, onChangeStage, onDelete, sortColumn, sortDirection, onSort }) => {
  const renderSortIcon = (column) => {
    if (sortColumn !== column) return null;
    return <span className="ml-1">{sortDirection === 'asc' ? '▲' : '▼'}</span>;
  };

  return (
    <div className="responsive-table-wrap overflow-x-auto bg-white border border-gray-100 rounded-2xl shadow-sm">
      <table className="w-full">
        <thead>
          <tr className="border-b border-gray-100 bg-gray-50">
            <th
              className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider cursor-pointer select-none"
              onClick={() => onSort && onSort('driveName')}
            >
              Drive Name{renderSortIcon('driveName')}
            </th>
            <th
              className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider cursor-pointer select-none"
              onClick={() => onSort && onSort('role')}
            >
              Role{renderSortIcon('role')}
            </th>
            <th
              className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider cursor-pointer select-none"
              onClick={() => onSort && onSort('candidates')}
            >
              Candidates{renderSortIcon('candidates')}
            </th>
            <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Stage</th>
            <th
              className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider cursor-pointer select-none"
              onClick={() => onSort && onSort('deadline')}
            >
              Deadline{renderSortIcon('deadline')}
            </th>
            <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
          </tr>
        </thead>
        <tbody>
          {drives.length === 0 ? (
            <tr>
              <td colSpan="6" className="text-center py-12 text-gray-500 font-medium bg-white">
                No drives found
              </td>
            </tr>
          ) : (
            drives.map((drive) => (
              <DriveRow
                key={drive.id}
                drive={drive}
                onView={onView}
                onEdit={onEdit}
                onViewCandidates={onViewCandidates}
                onChangeStage={onChangeStage}
                onDelete={onDelete}
              />
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};