import { useState } from 'react';

export default function AdminAvatarUpload({ avatarUrl, fullName }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const imgError = Boolean(avatarUrl) && failedSrc === avatarUrl;

  const initials = fullName
    ? fullName.split(' ').filter(Boolean).map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : 'A';

  return (
    <div className="relative w-24 h-24 rounded-full overflow-hidden bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center shadow-lg">
      {avatarUrl && !imgError ? (
        <img
          src={avatarUrl}
          alt={fullName || 'Admin Avatar'}
          onError={() => setFailedSrc(avatarUrl)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span className="text-white text-3xl font-bold">{initials}</span>
      )}
    </div>
  );
}
