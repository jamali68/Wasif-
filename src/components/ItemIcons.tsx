import React from 'react';

export function StarItemIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon
        points="12,2.5 14.9,8.4 21.4,9.3 16.7,13.9 17.8,20.4 12,17.3 6.2,20.4 7.3,13.9 2.6,9.3 9.1,8.4"
        fill="#F59E0B"
        stroke="#FEF3C7"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function GemItemIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon
        points="12,2.5 20,12 12,21.5 4,12"
        fill="#10B981"
        stroke="#A7F3D0"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <polygon
        points="12,5.5 16,11.5 12,15.5 8,11.5"
        fill="rgba(255,255,255,0.28)"
      />
    </svg>
  );
}

export function CrownItemIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon
        points="4,18.5 3,8.5 8,12.5 12,4.5 16,12.5 21,8.5 20,18.5"
        fill="#FBBF24"
        stroke="#FEF3C7"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="14" r="2" fill="#EF4444" />
    </svg>
  );
}

export function HazardItemIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon
        points="12,2 14.3,6.5 19.1,4.9 17.5,9.7 22,12 17.5,14.3 19.1,19.1 14.3,17.5 12,22 9.7,17.5 4.9,19.1 6.5,14.3 2,12 6.5,9.7 4.9,4.9 9.7,6.5"
        fill="#1E293B"
        stroke="#EF4444"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M9 9L15 15M15 9L9 15"
        stroke="#FCA5A5"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
