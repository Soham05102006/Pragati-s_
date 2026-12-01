
import { PAGE_SIZE_OPTIONS } from "../../constants/studentConstants"

const StudentPagination = ({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  darkMode,
}) => {
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1)

  const start =
    totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1

  const end = Math.min(currentPage * pageSize, totalItems)

  const buttonBase = `px-3 py-1.5 text-sm rounded-lg border transition-colors duration-200
    focus:outline-none focus:ring-2 focus:ring-blue-500/40
    disabled:opacity-40 disabled:cursor-not-allowed`

  const normalButton = darkMode
    ? "border-[#263449] text-gray-300 hover:bg-[#1E293B] hover:border-blue-500/40"
    : "border-gray-200 text-gray-600 hover:bg-blue-50 hover:border-blue-200"

  const activeButton =
    "bg-blue-600 text-white border-blue-600 hover:bg-blue-700 hover:border-blue-700"

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4">

      {/* Page Size and Record Information */}
      <div
        className={`flex flex-wrap items-center justify-center gap-2 text-sm ${
          darkMode ? "text-gray-400" : "text-gray-500"
        }`}
      >
        <span>Show</span>

        <select
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          className={`rounded-lg px-2 py-1.5 text-sm outline-none cursor-pointer
            border focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500
            ${
              darkMode
                ? "bg-[#0B1220] border-[#263449] text-gray-300"
                : "bg-white border-gray-200 text-gray-700"
            }`}
        >
          {PAGE_SIZE_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <span className="text-center">
          per page • Showing {start}–{end} of {totalItems}
        </span>
      </div>

      {/* Pagination Controls */}
      <div className="flex flex-wrap items-center justify-center gap-1">

        {/* Previous */}
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1 || totalPages === 0}
          className={`${buttonBase} ${normalButton}`}
        >
          ‹ Prev
        </button>

        {/* Page Numbers */}
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            aria-current={p === currentPage ? "page" : undefined}
            className={`${buttonBase} ${
              p === currentPage ? activeButton : normalButton
            }`}
          >
            {p}
          </button>
        ))}

        {/* Next */}
        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages || totalPages === 0}
          className={`${buttonBase} ${normalButton}`}
        >
          Next ›
        </button>

      </div>
    </div>
  )
}

export default StudentPagination
