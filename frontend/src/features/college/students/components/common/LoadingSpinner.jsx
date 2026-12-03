const LoadingSpinner = ({ message = "Loading...", darkMode }) => (
  <div className={`flex flex-col items-center justify-center py-20 gap-3 ${darkMode ? 'bg-[#080B12]' : ''}`}>
    <div className={`w-10 h-10 border-4 rounded-full animate-spin ${darkMode ? 'border-[#1E3A5F] border-t-[#005BFF]' : 'border-blue-200 border-t-blue-600'}`} />
    <p className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-400'}`}>{message}</p>
  </div>
)

export default LoadingSpinner