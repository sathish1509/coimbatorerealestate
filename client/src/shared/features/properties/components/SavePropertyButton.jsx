import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useApp } from '@/shared/context/AppContext';

export function SavePropertyButton({ propertyId, showLabel = false, className = '' }) {
  const { savedIds, toggleSaveProperty } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const isSaved = savedIds.includes(propertyId);

  const handleSave = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const returnTo = location.pathname + location.search;
    const res = await toggleSaveProperty(propertyId, returnTo);
    if (res === 'deferred') {
      navigate(`/login?next=${encodeURIComponent(returnTo)}`);
    }
  };

  return (
    <button
      type="button"
      aria-label={isSaved ? 'Remove from saved lands' : 'Save land'}
      onClick={handleSave}
      className={`min-w-[44px] min-h-[44px] bg-[#FAF8F3] rounded-full flex items-center justify-center gap-1.5 shadow-sm cursor-pointer ${
        showLabel ? 'px-3.5 py-2 text-xs font-semibold text-[#12332A]' : ''
      } ${className}`}
    >
      <Heart
        className="w-4 h-4"
        fill={isSaved ? '#B08D4A' : 'none'}
        stroke={isSaved ? '#B08D4A' : '#12332A'}
        strokeWidth={1.8}
      />
      {showLabel && <span>{isSaved ? 'Saved' : 'Save'}</span>}
    </button>
  );
}

