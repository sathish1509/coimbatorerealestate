import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Badge } from '@/shared/components/ui/Badge';
import { SavePropertyButton } from '@/shared/features/properties/components/SavePropertyButton';

export function PropertyGallery({ property, mediaList }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const touchStartX = useRef(null);

  const mainMedia = mediaList[activeIdx] || mediaList[0];
  const isImg = mainMedia?.startsWith('data:') || mainMedia?.startsWith('http');

  const goPrev = () => setActiveIdx((i) => (i === 0 ? mediaList.length - 1 : i - 1));
  const goNext = () => setActiveIdx((i) => (i === mediaList.length - 1 ? 0 : i + 1));

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) goNext();
      else goPrev();
    }
    touchStartX.current = null;
  };

  return (
    <div className="min-w-0">
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-gradient-to-br from-[#7E9A86] to-[#2F5443] touch-pan-y"
      >
        {isImg && (
          <img
            src={mainMedia}
            alt={`${property.title} photo ${activeIdx + 1}`}
            width={800}
            height={600}
            className="w-full h-full object-cover block"
          />
        )}

        <span className="absolute top-3.5 left-3.5">
          <Badge status={property.status} />
        </span>

        <SavePropertyButton
          propertyId={property.id}
          showLabel
          className="absolute top-3 right-3"
        />

        {mediaList.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={goPrev}
              className="hidden lg:flex absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[#FAF8F3]/90 text-[#12332A] items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={goNext}
              className="hidden lg:flex absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[#FAF8F3]/90 text-[#12332A] items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-[#12332A]/70 px-3 py-1.5 rounded-full">
              {mediaList.map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all ${
                    activeIdx === idx ? 'w-4 bg-[#FAF8F3]' : 'w-1.5 bg-[#FAF8F3]/45'
                  }`}
                />
              ))}
              <span className="text-[#FAF8F3] text-xs font-medium ml-1">
                {activeIdx + 1}/{mediaList.length}
              </span>
            </div>
          </>
        )}
      </div>

      {mediaList.length > 1 && (
        <div className="flex gap-2.5 mt-3 overflow-x-auto">
          {mediaList.map((item, idx) => {
            const thumbIsImg = item.startsWith('data:') || item.startsWith('http');
            return (
              <button
                key={idx}
                type="button"
                aria-label={`View photo ${idx + 1}`}
                onClick={() => setActiveIdx(idx)}
                className={`flex-1 min-w-[60px] h-[72px] rounded-xl overflow-hidden cursor-pointer ${
                  activeIdx === idx ? 'border-2 border-[#12332A]' : 'border border-[#E7E2D6]'
                }`}
              >
                {thumbIsImg ? (
                  <img src={item} alt="" loading="lazy" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#7E9A86] to-[#2F5443]" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

