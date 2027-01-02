/** Original railway illustration (northern Ontario boreal line at dusk). Decorative. */
export function RailwayArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0F172A" />
          <stop offset="0.7" stopColor="#1E293B" />
          <stop offset="1" stopColor="#1e3a5f" />
        </linearGradient>
        <linearGradient id="rail" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#06B6D4" stopOpacity="0" />
          <stop offset="0.5" stopColor="#06B6D4" stopOpacity="0.9" />
          <stop offset="1" stopColor="#2563EB" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <rect width="800" height="600" fill="url(#sky)" />
      {Array.from({ length: 40 }).map((_, i) => (
        <circle key={i} cx={(i * 197) % 800} cy={(i * 89) % 260} r={i % 3 === 0 ? 1.4 : 0.8} fill="#fff" opacity={0.25 + (i % 4) * 0.1} />
      ))}
      <circle cx="640" cy="130" r="38" fill="#06B6D4" opacity="0.12" />
      <circle cx="640" cy="130" r="22" fill="#e2e8f0" opacity="0.5" />
      <path d="M0 360 L80 300 L140 340 L220 270 L300 330 L380 280 L470 335 L560 260 L650 320 L730 285 L800 330 V600 H0Z" fill="#1E293B" />
      {Array.from({ length: 34 }).map((_, i) => {
        const x = i * 25 - 10;
        const h = 40 + ((i * 37) % 45);
        const base = 410 - ((i * 13) % 20);
        return <path key={i} d={`M${x} ${base} L${x + 10} ${base - h} L${x + 20} ${base}Z`} fill="#0b1324" opacity="0.95" />;
      })}
      <rect y="405" width="800" height="195" fill="#0b1324" />
      <g opacity="0.6">
        {Array.from({ length: 30 }).map((_, i) => (
          <rect key={i} x={i * 28} y="468" width="16" height="4" rx="1" fill="#334155" />
        ))}
      </g>
      <rect y="462" width="800" height="2.5" fill="url(#rail)" />
      <rect y="476" width="800" height="2.5" fill="url(#rail)" />
      <g transform="translate(250 404)">
        <rect x="0" y="12" width="250" height="48" rx="6" fill="#1E293B" stroke="#334155" />
        <rect x="250" y="4" width="120" height="56" rx="8" fill="#2563EB" />
        <path d="M370 4 h18 a14 14 0 0 1 14 14 v42 h-32z" fill="#1d4ed8" />
        <rect x="262" y="14" width="40" height="18" rx="3" fill="#bae6fd" opacity="0.9" />
        <rect x="312" y="14" width="40" height="18" rx="3" fill="#bae6fd" opacity="0.9" />
        <rect x="376" y="14" width="18" height="18" rx="3" fill="#e0f2fe" />
        {[20, 70, 120, 170].map((x) => (
          <rect key={x} x={x} y="22" width="34" height="14" rx="2" fill="#06B6D4" opacity="0.35" />
        ))}
        <rect x="250" y="40" width="152" height="4" fill="#06B6D4" />
        {[30, 90, 160, 220, 280, 340, 385].map((x) => (
          <circle key={x} cx={x} cy="62" r="7" fill="#0F172A" stroke="#64748b" strokeWidth="2" />
        ))}
        <path d="M402 30 L800 -10 L800 70 Z" fill="#fef9c3" opacity="0.07" />
      </g>
    </svg>
  );
}
