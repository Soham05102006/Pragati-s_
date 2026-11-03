const ActivityFilters = ({ filters = {}, setFilters, activities = [] }) => {
  const handleChange = (e) => {
    if (!setFilters) return;
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
  };

  return (
    <div className="flex flex-col lg:flex-row items-center justify-between gap-4 p-4 bg-white rounded-lg shadow">
      <div className="w-full lg:flex-grow">
        <input
          name="search"
          type="text"
          value={filters.search || ''}
          onChange={handleChange}
          placeholder="Search activities by title or type..."
          className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
        />
      </div>
      <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 w-full lg:w-auto">
        <select name="type" value={filters.type || 'all'} onChange={handleChange} aria-label="Filter by activity type" className="w-full sm:w-auto px-4 py-2 border border-gray-300 rounded-md">
          <option value="all">All Types</option>
          {[
            ['assignment', 'Assignment'],
            ['quiz', 'Quiz'],
            ['coding', 'Practice Task'],
            ['case_study', 'Case Study'],
            ['session', 'Session Activity'],
            ['career', 'Career Activity'],
            ['resource', 'Resource'],
          ].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <select name="status" value={filters.status || 'all'} onChange={handleChange} aria-label="Filter by activity status" className="w-full sm:w-auto px-4 py-2 border border-gray-300 rounded-md">
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>
        <select name="mentee" value={filters.mentee || 'all'} onChange={handleChange} aria-label="Filter by assignment target" className="w-full sm:w-auto px-4 py-2 border border-gray-300 rounded-md">
          <option value="all">All Assignment Targets</option>
          {[...new Set(activities.map((activity) => activity.assignTo).filter(Boolean))].map((target) => (
            <option key={target} value={target}>{target === 'all' ? 'All Mentees' : target}</option>
          ))}
        </select>
      </div>
    </div>
  );
};

export default ActivityFilters;
