const CodingConfigFields = ({ value = {}, onChange }) => {
  const languages = value.allowedLanguages || [];
  const testCases = value.testCases || [];

  const toggleLanguage = (language) => {
    onChange(
      "allowedLanguages",
      languages.includes(language)
        ? languages.filter((item) => item !== language)
        : [...languages, language],
    );
  };

  return (
    <div className="p-4 border border-dashed rounded-md border-gray-300">
        <h3 className="font-semibold text-gray-700">Coding Settings</h3>
        <div className="mt-4">
            <label htmlFor="allowedLanguages" className="block text-sm font-medium text-gray-700">Allowed Languages</label>
            <div className="mt-2 flex flex-wrap gap-3">
              {["JavaScript", "Python", "Java", "C++"].map((language) => (
                <label key={language} className="flex items-center gap-2 text-sm text-gray-700">
                  <input type="checkbox" checked={languages.includes(language)} onChange={() => toggleLanguage(language)} />
                  {language}
                </label>
              ))}
            </div>
        </div>
        <div className="mt-6">
            <h4 className="text-sm font-medium text-gray-700">Test Cases</h4>
            {testCases.map((testCase, index) => (
              <div key={index} className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <input aria-label={`Test case ${index + 1} input`} value={testCase.input} onChange={(event) => onChange("testCases", testCases.map((item, itemIndex) => itemIndex === index ? { ...item, input: event.target.value } : item))} placeholder="Input" className="rounded-md border-gray-300" />
                <input aria-label={`Test case ${index + 1} expected output`} value={testCase.expectedOutput} onChange={(event) => onChange("testCases", testCases.map((item, itemIndex) => itemIndex === index ? { ...item, expectedOutput: event.target.value } : item))} placeholder="Expected output" className="rounded-md border-gray-300" />
                <button type="button" onClick={() => onChange("testCases", testCases.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Remove test case ${index + 1}`} className="px-2 text-red-600">Remove</button>
              </div>
            ))}
            <button type="button" onClick={() => onChange("testCases", [...testCases, { input: "", expectedOutput: "" }])} className="mt-2 px-3 py-1 text-sm text-indigo-600 bg-indigo-100 rounded-md hover:bg-indigo-200">
                + Add Test Case
            </button>
        </div>
    </div>
  );
};

export default CodingConfigFields;
