import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { MoreVertical } from 'lucide-react';
import { TrainingStatusBadge } from './TrainingStatusBadge';

export const TrainingRow = ({ program, onMenuClick }) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [dropdownCoords, setDropdownCoords] = useState({ top: 0, left: 0 });
  const dropdownRef = useRef(null);
  const buttonRef = useRef(null);

  const updateDropdownPosition = useCallback(() => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const dropdownHeight = 230;
      const dropdownWidth = 208; // w-52 in Tailwind is 13rem = 208px

      const spaceBelow = window.innerHeight - rect.bottom;
      // If not enough room below and enough room above, flip upward
      const shouldOpenUpward = spaceBelow < dropdownHeight && rect.top >= dropdownHeight;

      const top = shouldOpenUpward ? rect.top - dropdownHeight - 4 : rect.bottom + 4;
      const left = Math.max(12, Math.min(rect.right - dropdownWidth, window.innerWidth - dropdownWidth - 12));

      setDropdownCoords({ top, left });
    }
  }, []);

  const handleDropdownToggle = (e) => {
    e.stopPropagation();
    if (!isDropdownOpen) {
      updateDropdownPosition();
      setIsDropdownOpen(true);
    } else {
      setIsDropdownOpen(false);
    }
  };

  useEffect(() => {
    if (!isDropdownOpen) return;

    const handleOutsideClick = (e) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target)
      ) {
        setIsDropdownOpen(false);
      }
    };

    const handleScrollOrResize = () => {
      setIsDropdownOpen(false);
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDropdownOpen]);

  const renderProgressBar = (percentage, type = 'completion') => {
    const numValue = parseInt(percentage) || 0;
    const barColor = type === 'completion' ? 'bg-indigo-500' : 'bg-violet-500';

    return (
      <div className="flex items-center gap-2">
        <div className="flex-1 max-w-xs h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
          <div
            className={`h-full ${barColor} rounded-full transition-all`}
            style={{ width: `${numValue}%` }}
          />
        </div>

        <span className="text-sm font-semibold text-gray-700 dark:text-slate-200 min-w-12 text-right">
          {percentage}
        </span>
      </div>
    );
  };

  const handleMenuItemClick = (action) => {
    setIsDropdownOpen(false);
    onMenuClick(program, action);
  };

  return (
    <tr className="border-b border-slate-200 dark:border-slate-700 hover:bg-indigo-50/60 dark:hover:bg-indigo-500/10 transition-colors">
      <td className="px-6 py-4">
        <div className="font-semibold text-gray-900 dark:text-white text-sm">
          {program.program}
        </div>
      </td>

      <td className="px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-white flex items-center justify-center text-xs font-semibold">
            {program.mentorInitials}
          </div>

          <span className="text-sm text-gray-600 dark:text-slate-300">
            {program.mentor}
          </span>
        </div>
      </td>

      <td className="px-6 py-4">
        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-slate-300">
          <svg
            className="w-4 h-4 text-indigo-400"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" />
          </svg>

          {program.students}
        </div>
      </td>

      <td className="px-6 py-4">
        {renderProgressBar(program.completion, 'completion')}
      </td>

      <td className="px-6 py-4">
        {renderProgressBar(program.attendance, 'attendance')}
      </td>

      <td className="px-6 py-4">
        <TrainingStatusBadge status={program.status} />
      </td>

      <td className="px-6 py-4">
        <div className="relative">
          <button
            ref={buttonRef}
            onClick={handleDropdownToggle}
            className="p-2 hover:bg-indigo-100 dark:hover:bg-slate-700 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            aria-label="Training actions"
            aria-haspopup="true"
            aria-expanded={isDropdownOpen}
          >
            <MoreVertical className="w-4 h-4 text-gray-400 dark:text-slate-400" />
          </button>

          {isDropdownOpen &&
            typeof document !== 'undefined' &&
            createPortal(
              <div
                ref={dropdownRef}
                style={{
                  position: 'fixed',
                  top: `${dropdownCoords.top}px`,
                  left: `${dropdownCoords.left}px`,
                  zIndex: 9999,
                }}
                className="w-52 bg-[#1e1b4b] border border-indigo-700 rounded-xl shadow-xl py-1.5 animate-in fade-in zoom-in-95 duration-100"
                role="menu"
              >
                <button
                  onClick={() => handleMenuItemClick('view')}
                  className="block w-full text-left px-4 py-2.5 text-sm text-white hover:bg-indigo-900 transition"
                  role="menuitem"
                >
                  View Program
                </button>

                <button
                  onClick={() => handleMenuItemClick('edit')}
                  className="block w-full text-left px-4 py-2.5 text-sm text-white hover:bg-indigo-900 transition"
                  role="menuitem"
                >
                  Edit Program
                </button>

                <button
                  onClick={() => handleMenuItemClick('manage')}
                  className="block w-full text-left px-4 py-2.5 text-sm text-white hover:bg-indigo-900 transition"
                  role="menuitem"
                >
                  Manage Students
                </button>

                <button
                  onClick={() => handleMenuItemClick('complete')}
                  className="block w-full text-left px-4 py-2.5 text-sm text-white hover:bg-indigo-900 transition"
                  role="menuitem"
                >
                  Mark Complete
                </button>

                <div className="my-1 border-t border-indigo-800" />

                <button
                  onClick={() => handleMenuItemClick('delete')}
                  className="block w-full text-left px-4 py-2.5 text-sm text-red-400 hover:bg-red-500/10 transition"
                  role="menuitem"
                >
                  Delete Program
                </button>
              </div>,
              document.body
            )}
        </div>
      </td>
    </tr>
  );
};