import React from 'react';
import { BackgroundStyle } from '../../types';

interface BotanicalBackdropProps {
  styleType: BackgroundStyle;
  opacity: number;
}

export const BotanicalBackdrop: React.FC<BotanicalBackdropProps> = ({ styleType, opacity }) => {
  if (styleType === 'none') return null;

  const safeOpacity = Math.max(0.04, Math.min(0.45, Number(opacity) || 0.18));

  return (
    <div
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 no-print"
      aria-hidden="true"
    >
      {styleType === 'botanical' && (
        <>
          {/* Repeating soft botanical line-art wallpaper */}
          <svg
            className="absolute inset-0 w-full h-full"
            style={{ opacity: safeOpacity }}
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <pattern
                id="ryani-botanical-tile"
                width="260"
                height="260"
                patternUnits="userSpaceOnUse"
              >
                {/* Delicate stem & blossom motif */}
                <g fill="none" stroke="#B08D57" strokeWidth="1" strokeLinecap="round">
                  <path d="M 35 220 C 55 165, 85 130, 128 75" opacity="0.7" />
                  <path d="M 65 170 C 40 162, 28 145, 34 125 C 52 130, 62 148, 65 170 Z" opacity="0.55" />
                  <path d="M 85 138 C 110 144, 126 130, 128 110 C 106 110, 92 122, 85 138 Z" opacity="0.55" />
                  <path d="M 106 105 C 86 92, 82 72, 92 56 C 108 66, 112 85, 106 105 Z" opacity="0.5" />
                  {/* Petals */}
                  <path d="M 128 75 C 120 55, 134 40, 146 52 C 152 60, 142 73, 128 75 Z" opacity="0.7" />
                  <path d="M 128 75 C 146 65, 162 76, 152 90 C 144 96, 132 88, 128 75 Z" opacity="0.7" />
                  <path d="M 128 75 C 110 66, 98 80, 110 92 C 118 98, 125 89, 128 75 Z" opacity="0.65" />
                  <circle cx="128" cy="75" r="3" fill="#B08D57" opacity="0.55" />

                  {/* Secondary airy sprig */}
                  <path d="M 210 245 C 195 205, 198 165, 222 132" opacity="0.5" />
                  <path d="M 204 196 C 184 190, 176 176, 182 162 C 197 167, 204 180, 204 196 Z" opacity="0.45" />
                  <path d="M 207 165 C 224 168, 236 156, 234 142 C 218 143, 210 153, 207 165 Z" opacity="0.45" />
                  <circle cx="224" cy="128" r="2.2" fill="#9F5A62" opacity="0.4" />
                  <circle cx="176" cy="48" r="1.8" fill="#B08D57" opacity="0.4" />
                </g>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#ryani-botanical-tile)" />
          </svg>

          {/* Corner luxury peony / magnolia flourish top-right */}
          <svg
            className="absolute -top-12 -right-12 w-96 h-96 text-[#B08D57]"
            style={{ opacity: Math.min(0.45, safeOpacity * 1.25) }}
            viewBox="0 0 320 320"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M 290 20 C 240 60, 210 120, 175 185"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <path
              d="M 248 65 C 215 45, 190 52, 185 75 C 208 82, 232 78, 248 65 Z"
              stroke="currentColor"
              strokeWidth="1"
            />
            <path
              d="M 218 112 C 252 108, 272 126, 266 148 C 242 146, 224 132, 218 112 Z"
              stroke="currentColor"
              strokeWidth="1"
            />
            <path
              d="M 196 146 C 165 130, 148 144, 152 166 C 172 170, 188 160, 196 146 Z"
              stroke="currentColor"
              strokeWidth="1"
            />
            <circle cx="172" cy="190" r="16" stroke="#9F5A62" strokeWidth="0.9" opacity="0.65" />
            <circle cx="172" cy="190" r="7" stroke="currentColor" strokeWidth="0.9" />
          </svg>

          {/* Soft Warm Ivory radial scrim to guarantee crisp text/table legibility */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 35%, rgba(250, 248, 245, 0.72) 0%, rgba(250, 248, 245, 0.38) 100%)',
            }}
          />
        </>
      )}

      {styleType === 'gold-lines' && (
        <>
          <svg
            className="absolute inset-0 w-full h-full"
            style={{ opacity: safeOpacity }}
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <pattern
                id="ryani-atelier-grid"
                width="160"
                height="160"
                patternUnits="userSpaceOnUse"
              >
                <g fill="none" stroke="#B08D57" strokeWidth="0.75">
                  <path d="M 80 0 L 160 80 L 80 160 L 0 80 Z" opacity="0.45" />
                  <circle cx="80" cy="80" r="18" opacity="0.3" />
                  <circle cx="80" cy="80" r="2" fill="#B08D57" opacity="0.45" />
                </g>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#ryani-atelier-grid)" />
          </svg>
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 40%, rgba(250, 248, 245, 0.7) 0%, rgba(250, 248, 245, 0.35) 100%)',
            }}
          />
        </>
      )}
    </div>
  );
};
