import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { FiMoreVertical } from 'react-icons/fi';
import { Eye, Pencil } from 'lucide-react';
import { StatusBadge } from './StatusBadge';

const getAvatarBgColor = (avatar) => {
  const av = (avatar || "").toUpperCase();
  if (av === "RP") return "#1e88e5";
  if (av === "PS") return "#0284c7";
  if (av === "AK") return "#3f51b5";
  if (av === "SR") return "#00bcd4";
  if (av === "VS") return "#1565c0";
  return "#3b82f6";
};

export const CandidateRow = ({
  candidate,
  onSelect,
  onEdit,
  isSelected,
  onToggleSelect
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });

  const menuRef = useRef(null);
  const buttonRef = useRef(null);

  const updateMenuPosition = () => {
    if (!buttonRef.current) return;

    const rect = buttonRef.current.getBoundingClientRect();
    const menuHeight = 100;
    const menuWidth = 192;

    const top =
      rect.bottom + 4 + menuHeight > window.innerHeight
        ? Math.max(8, rect.top - menuHeight - 4)
        : rect.bottom + 4;

    const left = Math.max(
      8,
      Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8)
    );

    setMenuPosition({ top, left });
  };

  useEffect(() => {
    if (!isMenuOpen) return;

    const handleOutsideClick = (e) => {
      if (
        !menuRef.current?.contains(e.target) &&
        !buttonRef.current?.contains(e.target)
      ) {
        setIsMenuOpen(false);
      }
    };

    const handleEscape = (e) => {
      if (e.key === 'Escape') setIsMenuOpen(false);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('scroll', updateMenuPosition, true);
    window.addEventListener('resize', updateMenuPosition);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('scroll', updateMenuPosition, true);
      window.removeEventListener('resize', updateMenuPosition);
    };
  }, [isMenuOpen]);

  return (
    <tr
      onClick={() => onSelect(candidate)}
      className={`border-b border-gray-100 transition-colors duration-200 cursor-pointer ${isSelected ? 'bg-blue-50/70 hover:bg-blue-50' : 'hover:bg-blue-50/50'
        }`}
    >
      <td className="px-6 py-5" onClick={(e) => e.stopPropagation()}>
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggleSelect(candidate.id)}
          className="h-5 w-5 rounded-md border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
        />
      </td>

      <td className="px-6 py-5">
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ flexShrink: 0 }}>
            <div
              className="h-12 w-12 rounded-full flex items-center justify-center text-white font-bold text-base shadow-sm"
              style={{
                backgroundColor: getAvatarBgColor(candidate.avatar),
                width: '48px',
                height: '48px',
                borderRadius: '50%'
              }}
            >
              {candidate.avatar}
            </div>
          </div>
          <div>
            <p className="font-semibold text-gray-900 text-base">
              {candidate.name}
            </p>
          </div>
        </div>
      </td>

      <td className="px-6 py-5">
        <p className="text-gray-700 font-medium">{candidate.college}</p>
      </td>

      <td className="px-6 py-5">
        <p className="text-gray-700 font-medium">{candidate.role}</p>
      </td>

      <td className="px-6 py-5">
        <div className="flex items-center gap-2">
          <span className="text-lg">🏅</span>
          <span className="font-bold text-gray-900 text-base">
            {candidate.score}%
          </span>
        </div>
      </td>

      <td className="px-6 py-5">
        <StatusBadge status={candidate.status} />
      </td>

      <td className="px-6 py-5">
        <div className="relative">
          <button
            ref={buttonRef}
            type="button"
            onClick={(e) => {
              e.stopPropagation();

              if (!isMenuOpen) updateMenuPosition();

              setIsMenuOpen((prev) => !prev);
            }}
            className="p-2 hover:bg-gray-200/60 rounded-lg transition-colors duration-150"
            aria-label="Candidate actions"
            aria-expanded={isMenuOpen}
          >
            <FiMoreVertical size={20} className="text-gray-500" />
          </button>

          {isMenuOpen &&
            createPortal(
              <div
                ref={menuRef}
                role="menu"
                aria-label="Candidate actions"
                className="fixed w-48 bg-white dark:bg-gray-900 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl py-1.5 z-[9999]"
                style={{
                  top: menuPosition.top,
                  left: menuPosition.left
                }}
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsMenuOpen(false);
                    onSelect(candidate);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-gray-800 dark:text-gray-100 hover:bg-blue-50 dark:hover:bg-gray-700 hover:text-blue-700 dark:hover:text-blue-400 transition-colors duration-200 text-left cursor-pointer"
                >
                  <Eye size={16} className="text-gray-500 dark:text-gray-300" />
                  View Profile
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsMenuOpen(false);
                    onEdit(candidate);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-gray-800 dark:text-gray-100 hover:bg-blue-50 dark:hover:bg-gray-700 hover:text-blue-700 dark:hover:text-blue-400 transition-colors duration-200 text-left cursor-pointer"
                >
                  <Pencil size={16} className="text-gray-500 dark:text-gray-300" />
                  Edit Candidate
                </button>
              </div>,
              document.body
            )}
        </div>
      </td>
    </tr>
  );
};