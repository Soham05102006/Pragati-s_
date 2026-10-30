const RubricBuilder = ({ value = [], onChange }) => {
  return (
    <div className="p-4 border border-dashed rounded-md border-gray-300">
        <h3 className="font-semibold text-gray-700">Rubric Builder</h3>
        <div className="mt-4 space-y-4">
            {value.map((criterion, index) => (
              <div key={index} className="flex items-center gap-4">
                <input type="text" aria-label={`Criterion ${index + 1}`} value={criterion.name} onChange={(event) => onChange(value.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item))} placeholder="Criterion" className="flex-grow border-gray-300 rounded-md shadow-sm" />
                <input type="number" aria-label={`Criterion ${index + 1} weight`} min="0" max="100" value={criterion.weight} onChange={(event) => onChange(value.map((item, itemIndex) => itemIndex === index ? { ...item, weight: Number(event.target.value) } : item))} placeholder="Weight %" className="w-24 border-gray-300 rounded-md shadow-sm" />
                <button type="button" aria-label={`Remove criterion ${index + 1}`} onClick={() => onChange(value.filter((_, itemIndex) => itemIndex !== index))} className="text-gray-500 hover:text-red-600">&times;</button>
              </div>
            ))}
        </div>
        <button type="button" onClick={() => onChange([...value, { name: "", weight: 0 }])} className="mt-4 px-3 py-1 text-sm text-indigo-600 bg-indigo-100 rounded-md hover:bg-indigo-200">
            + Add Criterion
        </button>
    </div>
  );
};

export default RubricBuilder;
