import ChartWrapper from "./ChartWrapper";

const RevenueChart = ({ data, darkMode }) => {
  const available = data?.unavailable !== true && Array.isArray(data?.monthlyRevenue) && data.monthlyRevenue.length > 0;
  return (
    <ChartWrapper darkMode={darkMode} title="Revenue Analytics" subtitle="Institutional revenue tracking" badge={available ? "Live data" : "Unavailable"}>
      {available ? (
        <div className="h-full min-h-[250px] flex flex-col justify-center gap-2">
          <p className={`text-sm ${darkMode ? "text-gray-300" : "text-gray-700"}`}>Revenue records are available through the configured institutional billing data.</p>
          <p className="text-2xl font-bold">₹{Number(data.totalRevenue || 0).toLocaleString("en-IN")}</p>
          <p className={`text-xs ${darkMode ? "text-gray-400" : "text-gray-500"}`}>Total recorded revenue</p>
        </div>
      ) : (
        <div className={`h-full min-h-[250px] flex items-center justify-center text-sm text-center px-6 ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
          {data?.message || "Revenue tracking is not configured for this college. No sample figures are shown."}
        </div>
      )}
    </ChartWrapper>
  );
};
export default RevenueChart;
