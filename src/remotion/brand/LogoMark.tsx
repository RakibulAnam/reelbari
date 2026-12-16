import React from "react";

/**
 * Reelbari mark: a tilted reel-shaped phone sticker with a little roof (bari = home) and a play button.
 * Pure SVG with relative imports only, so the website and the video watermark share it.
 */
export const LOGO_INK = "#1a1033";

/** Pass title="" when the mark sits beside the name: it is then hidden from screen readers. */
export const LogoMark: React.FC<{ size?: number; title?: string; className?: string }> = ({ size = 40, title = "Reelbari", className }) => (
  <svg width={size} height={size} viewBox="18 4 84 112" className={className} {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}>
    <g transform="rotate(-8 60 60)">
      <rect x="36" y="14" width="52" height="94" rx="12" fill="#e5007e" transform="translate(6 6)" />
      <rect x="36" y="14" width="52" height="94" rx="12" fill="#fff4d6" stroke={LOGO_INK} strokeWidth="7" />
      <path d="M44 40 L62 26 L80 40" fill="none" stroke={LOGO_INK} strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M54 56 L72 67 L54 78 Z" fill="#ffc21a" stroke={LOGO_INK} strokeWidth="5" strokeLinejoin="round" />
      <path d="M50 94 H74" stroke={LOGO_INK} strokeWidth="6" strokeLinecap="round" />
    </g>
  </svg>
);
