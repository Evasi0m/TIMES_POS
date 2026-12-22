import React from 'react';

const NOTE = 'M16 2h-3.6v13.2a2.9 2.9 0 1 1-2-2.8V8.7a6.6 6.6 0 1 0 5.6 6.5V8.6A8 8 0 0 0 21 10.3V6.7A5 5 0 0 1 16 2z';

/** White TikTok note with its cyan/red offset, for dark surfaces. */
export default function TikTokNote({ size = 19 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={NOTE} fill="#25f4ee" transform="translate(-1.3 -1)"/>
      <path d={NOTE} fill="#fe2c55" transform="translate(1.3 1)"/>
      <path d={NOTE} fill="#fff"/>
    </svg>
  );
}
