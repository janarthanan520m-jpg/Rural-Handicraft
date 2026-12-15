import { useState } from 'react';
import { Package } from 'lucide-react';

interface ProductImageProps {
  imageUrl: string;
  title: string;
  category: string;
  className?: string;
}

export function ProductImage({
  imageUrl,
  title,
  category,
  className = 'w-full h-full object-cover',
}: ProductImageProps) {
  const [hasError, setHasError] = useState(false);

  if (imageUrl === 'svg://stone-fiber') {
    return (
      <div
        className={`relative w-full h-full bg-[#EFECE5] flex items-center justify-center overflow-hidden ${className}`}
        role="img"
        aria-label={title}
      >
        <svg
          viewBox="0 0 400 300"
          className="w-full h-full"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect width="400" height="300" fill="#EFECE5" />
          <g stroke="#C7BFB0" strokeWidth="1">
            <line x1="0" y1="220" x2="400" y2="220" />
            <line x1="0" y1="245" x2="400" y2="245" />
          </g>
          {/* Woven banana-fiber runner */}
          <rect x="75" y="132" width="250" height="94" rx="4" fill="#D8CEBA" stroke="#9C8F77" strokeWidth="1.5" />
          <g stroke="#B8AA90" strokeWidth="1.2">
            <line x1="88" y1="148" x2="312" y2="148" />
            <line x1="88" y1="162" x2="312" y2="162" />
            <line x1="88" y1="176" x2="312" y2="176" />
            <line x1="88" y1="190" x2="312" y2="190" />
            <line x1="88" y1="204" x2="312" y2="204" />
            <line x1="115" y1="138" x2="115" y2="220" />
            <line x1="285" y1="138" x2="285" y2="220" />
          </g>
          {/* Indigo handwoven border stripe */}
          <rect x="92" y="132" width="16" height="94" fill="#1E3A5F" opacity="0.85" />
          <rect x="292" y="132" width="16" height="94" fill="#1E3A5F" opacity="0.85" />
          {/* Hand-turned soapstone trivet */}
          <ellipse cx="200" cy="176" rx="54" ry="44" fill="#8D8B84" stroke="#5A5852" strokeWidth="1.5" />
          <ellipse cx="200" cy="172" rx="46" ry="36" fill="#A5A29A" />
          <circle cx="200" cy="172" r="22" fill="none" stroke="#6E6C65" strokeWidth="1.5" strokeDasharray="4 4" />
          <circle cx="200" cy="172" r="8" fill="#5A5852" />
        </svg>
        <span className="absolute bottom-3 left-4 text-[11px] font-medium text-zinc-600 tracking-wide">
          {category}
        </span>
      </div>
    );
  }

  if (hasError || !imageUrl) {
    return (
      <div
        className={`w-full h-full bg-[#EFECE5] flex flex-col items-center justify-center p-6 text-center ${className}`}
      >
        <Package className="w-8 h-8 text-zinc-400 mb-2" strokeWidth={1.5} />
        <p className="text-xs font-medium text-zinc-600 line-clamp-2 max-w-[180px]">
          {title}
        </p>
        <p className="text-[11px] text-zinc-400 mt-1">{category}</p>
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt={title}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
