/**
 * Theme-aware schematic/PCB-style inline SVG illustrations for listings without uploaded photos.
 */
function CategorySchematic({ category }) {
  const stroke = 'currentColor';
  switch (category) {
    case 'Microcontroller Board':
      return (
        <svg viewBox="0 0 180 110" className="w-40 h-24 text-primary" fill="none" aria-hidden="true">
          <rect x="22" y="14" width="136" height="82" rx="8" stroke={stroke} strokeWidth="2.5" fill="currentColor" fillOpacity="0.08" />
          <rect x="10" y="36" width="18" height="38" rx="2" stroke={stroke} strokeWidth="2" fill="currentColor" fillOpacity="0.16" />
          <rect x="64" y="34" width="48" height="42" rx="4" stroke={stroke} strokeWidth="2.2" fill="currentColor" fillOpacity="0.18" />
          <circle cx="132" cy="30" r="4" fill="currentColor" fillOpacity="0.55" />
          <circle cx="132" cy="44" r="3" stroke={stroke} strokeWidth="1.5" />
          {[36, 48, 60, 72, 84, 96, 108, 120].map((x) => (
            <g key={x}>
              <circle cx={x} cy="21" r="2.2" fill="currentColor" />
              <circle cx={x} cy="89" r="2.2" fill="currentColor" />
            </g>
          ))}
          <path d="M50 55h14M112 55h28M88 26v8M88 76v8" stroke={stroke} strokeWidth="1.5" strokeOpacity="0.6" />
        </svg>
      );
    case 'Sensor':
      return (
        <svg viewBox="0 0 180 110" className="w-40 h-24 text-secondary" fill="none" aria-hidden="true">
          <rect x="34" y="18" width="112" height="74" rx="8" stroke={stroke} strokeWidth="2.5" fill="currentColor" fillOpacity="0.08" />
          <circle cx="68" cy="52" r="19" stroke={stroke} strokeWidth="2.2" fill="currentColor" fillOpacity="0.12" />
          <circle cx="68" cy="52" r="9" stroke={stroke} strokeWidth="1.8" strokeDasharray="3 3" />
          <circle cx="114" cy="52" r="19" stroke={stroke} strokeWidth="2.2" fill="currentColor" fillOpacity="0.12" />
          <circle cx="114" cy="52" r="9" stroke={stroke} strokeWidth="1.8" strokeDasharray="3 3" />
          {[72, 84, 96, 108].map((x) => (
            <line key={x} x1={x} y1="92" x2={x} y2="104" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          ))}
        </svg>
      );
    case 'Display':
      return (
        <svg viewBox="0 0 180 110" className="w-40 h-24 text-info" fill="none" aria-hidden="true">
          <rect x="24" y="16" width="132" height="78" rx="8" stroke={stroke} strokeWidth="2.5" fill="currentColor" fillOpacity="0.08" />
          <rect x="36" y="28" width="108" height="50" rx="4" stroke={stroke} strokeWidth="2" fill="currentColor" fillOpacity="0.2" />
          <path d="M48 44h36M48 56h68M48 66h24" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          {[70, 82, 94, 106].map((x) => (
            <circle key={x} cx={x} cy="86" r="2.2" fill="currentColor" />
          ))}
        </svg>
      );
    case 'Actuator':
      return (
        <svg viewBox="0 0 180 110" className="w-40 h-24 text-accent" fill="none" aria-hidden="true">
          <rect x="38" y="34" width="90" height="48" rx="6" stroke={stroke} strokeWidth="2.5" fill="currentColor" fillOpacity="0.1" />
          <circle cx="106" cy="58" r="14" stroke={stroke} strokeWidth="2.2" fill="currentColor" fillOpacity="0.16" />
          <path d="M106 58l36-22" stroke={stroke} strokeWidth="5" strokeLinecap="round" />
          <circle cx="106" cy="58" r="4" fill="currentColor" />
          <path d="M24 52h14M24 62h14" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'Communication':
      return (
        <svg viewBox="0 0 180 110" className="w-40 h-24 text-success" fill="none" aria-hidden="true">
          <rect x="30" y="24" width="94" height="62" rx="6" stroke={stroke} strokeWidth="2.5" fill="currentColor" fillOpacity="0.08" />
          <rect x="46" y="40" width="44" height="30" rx="3" stroke={stroke} strokeWidth="2" fill="currentColor" fillOpacity="0.16" />
          <path d="M132 42a22 22 0 0 1 0 26M142 32a34 34 0 0 1 0 46" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="126" cy="55" r="3" fill="currentColor" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 180 110" className="w-40 h-24 text-primary" fill="none" aria-hidden="true">
          <rect x="26" y="22" width="128" height="66" rx="6" stroke={stroke} strokeWidth="2.5" fill="currentColor" fillOpacity="0.08" />
          <line x1="36" y1="36" x2="144" y2="36" stroke={stroke} strokeWidth="1.6" strokeDasharray="4 4" />
          <line x1="36" y1="74" x2="144" y2="74" stroke={stroke} strokeWidth="1.6" strokeDasharray="4 4" />
          {[46, 62, 78, 94, 110, 126].map((x) => (
            <g key={x}>
              <circle cx={x} cy="49" r="2.2" fill="currentColor" />
              <circle cx={x} cy="61" r="2.2" fill="currentColor" />
            </g>
          ))}
        </svg>
      );
  }
}

export default function ComponentVisual({ category = 'Component', logicVoltage = null, interfaces = [], className = '' }) {
  return (
    <div
      className={`relative w-full h-full bg-base-200 bg-tech-grid flex items-center justify-center overflow-hidden ${className}`}
    >
      <CategorySchematic category={category} />
      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-1 pointer-events-none">
        {logicVoltage != null ? (
          <span className="badge badge-neutral badge-xs font-mono tabular-nums">
            {logicVoltage}V
          </span>
        ) : (
          <span />
        )}
        {interfaces.length > 0 && interfaces[0] !== 'passive' && (
          <span className="badge badge-ghost badge-xs uppercase font-mono">
            {interfaces.slice(0, 2).join(' · ')}
          </span>
        )}
      </div>
    </div>
  );
}
