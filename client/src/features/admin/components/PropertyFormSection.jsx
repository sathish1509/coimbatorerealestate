import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export function PropertyFormSection({
  title,
  subtitle,
  badgeText,
  badgeTone = 'neutral',
  isOpen,
  onToggle,
  children,
}) {
  const toneClass =
    badgeTone === 'complete'
      ? 'bg-[#DCE8DF] text-[#12332A]'
      : badgeTone === 'warning'
        ? 'bg-[#F3E9D2] text-[#7A5C1E]'
        : 'bg-[#F2EEE3] text-[#5E6A64]';

  return (
    <section className="bg-white border border-[#E7E2D6] rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF8F3]/60 transition-colors cursor-pointer"
      >
        <div className="min-w-0">
          <h2 className="font-serif text-xl font-semibold text-[#1B1F1D]">{title}</h2>
          {subtitle && <p className="text-xs text-[#5E6A64] mt-0.5">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {badgeText && (
            <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${toneClass}`}>
              {badgeText}
            </span>
          )}
          {isOpen ? (
            <ChevronUp className="w-4 h-4 text-[#5E6A64]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#5E6A64]" />
          )}
        </div>
      </button>
      {isOpen && <div className="px-5 pb-5 pt-2 border-t border-[#EFEADD] space-y-4">{children}</div>}
    </section>
  );
}

