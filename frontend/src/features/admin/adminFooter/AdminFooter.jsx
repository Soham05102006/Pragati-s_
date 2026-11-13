import React from 'react';

export default function AdminFooter({ darkMode }) {
  return (
    <footer className={`py-4 px-6 text-center text-xs font-medium border-t transition-colors ${
      darkMode 
        ? 'bg-[#242424] text-gray-400 border-[#333333]' 
        : 'bg-white text-gray-500 border-gray-200'
    }`}>
      <span className="text-orange-500 font-semibold">Pragati</span> Enterprise Platform &copy; {new Date().getFullYear()} &bull; All Rights Reserved.
    </footer>
  );
}
