import React from 'react';

interface LogoProps {
  compact?: boolean;
  className?: string;
}

export const CryovantaLogo: React.FC<LogoProps> = ({ compact = false, className = '' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className || (compact ? 'w-8 h-8' : 'w-10 h-10')}
    aria-hidden="true"
  >
    <rect width="64" height="64" rx="14" fill="#FFFFFF" stroke="#DCE8EF" strokeWidth="2" />
    {/* Satellite orbital ring */}
    <ellipse
      cx="32"
      cy="32"
      rx="23"
      ry="9"
      transform="rotate(-24 32 32)"
      stroke="#0D9488"
      strokeWidth="2"
      strokeDasharray="4 3"
    />
    {/* Polar compass meridian circle */}
    <circle cx="32" cy="32" r="17" stroke="#0891B2" strokeWidth="1.4" opacity="0.45" />
    {/* Compass ticks */}
    <line x1="32" y1="10" x2="32" y2="14" stroke="#0891B2" strokeWidth="1.5" strokeLinecap="round" />
    <line x1="32" y1="50" x2="32" y2="54" stroke="#0891B2" strokeWidth="1.5" strokeLinecap="round" />
    <line x1="10" y1="32" x2="14" y2="32" stroke="#0891B2" strokeWidth="1.5" strokeLinecap="round" />
    <line x1="50" y1="32" x2="54" y2="32" stroke="#0891B2" strokeWidth="1.5" strokeLinecap="round" />
    {/* Faceted Antarctic ice formation */}
    <polygon points="32,13 45,39 32,34 19,39" fill="#0369A1" />
    <polygon points="32,13 45,39 32,34" fill="#0891B2" />
    {/* Submerged glacier reflection */}
    <polygon points="32,34 45,39 32,49 19,39" fill="#BAE6FD" />
    {/* Maritime vessel bow navigation chevron */}
    <polygon points="32,39 37,47 32,45 27,47" fill="#102D43" />
    {/* Orbiting satellite node */}
    <circle cx="51" cy="21" r="2.8" fill="#0D9488" />
  </svg>
);

export const CryovantaLoader: React.FC<{ label?: string }> = ({ label = 'Initializing Polar Intelligence Systems...' }) => (
  <div className="flex flex-col items-center justify-center p-8 gap-3" role="status" aria-live="polite">
    <div className="relative w-14 h-14 flex items-center justify-center">
      <svg viewBox="0 0 64 64" className="w-14 h-14 animate-spin" style={{ animationDuration: '4s' }}>
        <circle cx="32" cy="32" r="26" stroke="#DCE8EF" strokeWidth="3" fill="none" />
        <path d="M32 6 A26 26 0 0 1 58 32" stroke="#0891B2" strokeWidth="3" strokeLinecap="round" fill="none" />
        <circle cx="58" cy="32" r="3" fill="#0D9488" />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-3 h-3 rotate-45 bg-[#0369A1]" />
      </div>
    </div>
    <span className="text-xs font-mono-data text-[#52677A] tracking-wide">{label}</span>
  </div>
);
