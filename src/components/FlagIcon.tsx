import React from 'react';

interface FlagIconProps {
  code: string;
  className?: string;
}

/**
 * Crisp inline SVG rounded-rectangle flags for consistent rendering across all OS/browsers.
 */
export const FlagIcon: React.FC<FlagIconProps> = ({ code, className = 'w-9 h-6' }) => {
  const upper = code.toUpperCase();

  const renderSvgContent = () => {
    switch (upper) {
      case 'LAK':
        return (
          <>
            <rect width="36" height="24" fill="#CE1126" />
            <rect y="6" width="36" height="12" fill="#002868" />
            <circle cx="18" cy="12" r="4.5" fill="#FFFFFF" />
          </>
        );
      case 'KRW':
        return (
          <>
            <rect width="36" height="24" fill="#FFFFFF" />
            <circle cx="18" cy="12" r="5.5" fill="#CD2E3A" />
            <path d="M12.5,12 A5.5,5.5 0 0,0 23.5,12 A2.75,2.75 0 0,0 18,12 A2.75,2.75 0 0,1 12.5,12 Z" fill="#0047A0" />
            <g stroke="#111827" strokeWidth="1.2" strokeLinecap="butt">
              <line x1="7" y1="6.5" x2="10" y2="4.5" />
              <line x1="8" y1="8" x2="11" y2="6" />
              <line x1="9" y1="9.5" x2="12" y2="7.5" />
              <line x1="26" y1="4.5" x2="29" y2="6.5" />
              <line x1="25" y1="6" x2="28" y2="8" />
              <line x1="24" y1="7.5" x2="27" y2="9.5" />
              <line x1="7" y1="17.5" x2="10" y2="19.5" />
              <line x1="8" y1="16" x2="11" y2="18" />
              <line x1="9" y1="14.5" x2="12" y2="16.5" />
              <line x1="26" y1="19.5" x2="29" y2="17.5" />
              <line x1="25" y1="18" x2="28" y2="16" />
              <line x1="24" y1="16.5" x2="27" y2="14.5" />
            </g>
          </>
        );
      case 'CNY':
        return (
          <>
            <rect width="36" height="24" fill="#DE2910" />
            <polygon points="7,3.8 8,6.8 11,6.8 8.6,8.6 9.5,11.5 7,9.7 4.5,11.5 5.4,8.6 3,6.8 6,6.8" fill="#FFDE00" />
            <circle cx="13" cy="4.2" r="1" fill="#FFDE00" />
            <circle cx="15" cy="6.6" r="1" fill="#FFDE00" />
            <circle cx="15" cy="9.6" r="1" fill="#FFDE00" />
            <circle cx="13" cy="11.8" r="1" fill="#FFDE00" />
          </>
        );
      case 'USD':
        return (
          <>
            <rect width="36" height="24" fill="#FFFFFF" />
            {[0, 2, 4, 6, 8, 10, 12].map((i) => (
              <rect key={i} y={i * 1.85} width="36" height="1.85" fill={i % 2 === 0 ? '#B22234' : '#FFFFFF'} />
            ))}
            <rect width="16" height="13" fill="#3C3B6E" />
            <g fill="#FFFFFF">
              <circle cx="3.5" cy="3" r="0.8" />
              <circle cx="7.5" cy="3" r="0.8" />
              <circle cx="11.5" cy="3" r="0.8" />
              <circle cx="5.5" cy="5.5" r="0.8" />
              <circle cx="9.5" cy="5.5" r="0.8" />
              <circle cx="13.5" cy="5.5" r="0.8" />
              <circle cx="3.5" cy="8" r="0.8" />
              <circle cx="7.5" cy="8" r="0.8" />
              <circle cx="11.5" cy="8" r="0.8" />
              <circle cx="5.5" cy="10.5" r="0.8" />
              <circle cx="9.5" cy="10.5" r="0.8" />
            </g>
          </>
        );
      case 'THB':
        return (
          <>
            <rect width="36" height="24" fill="#A51931" />
            <rect y="4" width="36" height="16" fill="#F4F5F8" />
            <rect y="8" width="36" height="8" fill="#2D2A4A" />
          </>
        );
      case 'JPY':
        return (
          <>
            <rect width="36" height="24" fill="#FFFFFF" />
            <circle cx="18" cy="12" r="6" fill="#BC002D" />
          </>
        );
      case 'EUR':
        return (
          <>
            <rect width="36" height="24" fill="#003399" />
            <g fill="#FFCC00">
              {Array.from({ length: 12 }).map((_, i) => {
                const angle = (i * 30 * Math.PI) / 180;
                const cx = 18 + Math.cos(angle) * 7.2;
                const cy = 12 + Math.sin(angle) * 7.2;
                return <circle key={i} cx={cx} cy={cy} r="1" />;
              })}
            </g>
          </>
        );
      case 'VND':
        return (
          <>
            <rect width="36" height="24" fill="#DA251D" />
            <polygon
              points="18,5.5 19.7,10.5 25,10.5 20.7,13.6 22.3,18.5 18,15.4 13.7,18.5 15.3,13.6 11,10.5 16.3,10.5"
              fill="#FFFF00"
            />
          </>
        );
      case 'GBP':
        return (
          <>
            <rect width="36" height="24" fill="#012169" />
            <path d="M0,0 L36,24 M36,0 L0,24" stroke="#FFFFFF" strokeWidth="4" />
            <path d="M0,0 L36,24 M36,0 L0,24" stroke="#C8102E" strokeWidth="2" />
            <path d="M18,0 V24 M0,12 H36" stroke="#FFFFFF" strokeWidth="6" />
            <path d="M18,0 V24 M0,12 H36" stroke="#C8102E" strokeWidth="3.5" />
          </>
        );
      case 'AUD':
        return (
          <>
            <rect width="36" height="24" fill="#00008B" />
            <rect width="18" height="12" fill="#012169" />
            <path d="M0,0 L18,12 M18,0 L0,12" stroke="#FFFFFF" strokeWidth="2.2" />
            <path d="M9,0 V12 M0,6 H18" stroke="#FFFFFF" strokeWidth="3.2" />
            <path d="M9,0 V12 M0,6 H18" stroke="#C8102E" strokeWidth="1.8" />
            <circle cx="9" cy="17.5" r="2.1" fill="#FFFFFF" />
            <circle cx="27" cy="7" r="1.3" fill="#FFFFFF" />
            <circle cx="30.5" cy="12" r="1.3" fill="#FFFFFF" />
            <circle cx="25" cy="16.5" r="1.3" fill="#FFFFFF" />
          </>
        );
      case 'CAD':
        return (
          <>
            <rect width="36" height="24" fill="#FFFFFF" />
            <rect width="9" height="24" fill="#FF0000" />
            <rect x="27" width="9" height="24" fill="#FF0000" />
            <path d="M18,5 L19.6,9 L23,8.5 L21,12 L23.5,14 L19,14.5 L18.5,19 H17.5 L17,14.5 L12.5,14 L15,12 L13,8.5 L16.4,9 Z" fill="#FF0000" />
          </>
        );
      case 'SGD':
        return (
          <>
            <rect width="36" height="12" fill="#EF3340" />
            <rect y="12" width="36" height="12" fill="#FFFFFF" />
            <circle cx="9" cy="6" r="3.6" fill="#FFFFFF" />
            <circle cx="10.4" cy="6" r="3" fill="#EF3340" />
            <circle cx="12.5" cy="4.5" r="0.7" fill="#FFFFFF" />
            <circle cx="14" cy="6.2" r="0.7" fill="#FFFFFF" />
            <circle cx="12.2" cy="7.8" r="0.7" fill="#FFFFFF" />
          </>
        );
      case 'HKD':
        return (
          <>
            <rect width="36" height="24" fill="#DE2910" />
            <circle cx="18" cy="12" r="5" fill="#FFFFFF" opacity="0.92" />
            <circle cx="18" cy="12" r="2.2" fill="#DE2910" />
          </>
        );
      case 'TWD':
        return (
          <>
            <rect width="36" height="24" fill="#FE0000" />
            <rect width="18" height="12" fill="#000095" />
            <circle cx="9" cy="6" r="3.2" fill="#FFFFFF" />
          </>
        );
      case 'PHP':
        return (
          <>
            <rect width="36" height="12" fill="#0038A8" />
            <rect y="12" width="36" height="12" fill="#CE1126" />
            <polygon points="0,0 16,12 0,24" fill="#FFFFFF" />
            <circle cx="5.5" cy="12" r="2.5" fill="#FCD116" />
          </>
        );
      case 'MYR':
        return (
          <>
            <rect width="36" height="24" fill="#FFFFFF" />
            {[0, 2, 4, 6, 8, 10, 12].map((i) => (
              <rect key={i} y={i * 1.85} width="36" height="1.85" fill={i % 2 === 0 ? '#CC0001' : '#FFFFFF'} />
            ))}
            <rect width="17" height="13" fill="#010066" />
            <circle cx="7.5" cy="6.5" r="3.5" fill="#FFCC00" />
            <circle cx="8.8" cy="6.5" r="2.8" fill="#010066" />
            <circle cx="12" cy="6.5" r="1.5" fill="#FFCC00" />
          </>
        );
      case 'IDR':
        return (
          <>
            <rect width="36" height="12" fill="#FF0000" />
            <rect y="12" width="36" height="12" fill="#FFFFFF" />
          </>
        );
      case 'INR':
        return (
          <>
            <rect width="36" height="8" fill="#FF9933" />
            <rect y="8" width="36" height="8" fill="#FFFFFF" />
            <rect y="16" width="36" height="8" fill="#138808" />
            <circle cx="18" cy="12" r="3" fill="none" stroke="#000080" strokeWidth="1" />
            <circle cx="18" cy="12" r="0.8" fill="#000080" />
          </>
        );
      case 'CHF':
        return (
          <>
            <rect width="36" height="24" fill="#D52B1E" />
            <rect x="15.5" y="5" width="5" height="14" fill="#FFFFFF" />
            <rect x="11" y="9.5" width="14" height="5" fill="#FFFFFF" />
          </>
        );
      case 'NZD':
        return (
          <>
            <rect width="36" height="24" fill="#00247D" />
            <rect width="17" height="11" fill="#012169" />
            <path d="M8.5,0 V11 M0,5.5 H17" stroke="#FFFFFF" strokeWidth="2.6" />
            <path d="M8.5,0 V11 M0,5.5 H17" stroke="#CC142B" strokeWidth="1.4" />
            <circle cx="27" cy="6" r="1.4" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.6" />
            <circle cx="30" cy="11" r="1.4" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.6" />
            <circle cx="27" cy="17" r="1.4" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.6" />
          </>
        );
      case 'KHR':
        return (
          <>
            <rect width="36" height="24" fill="#032EA1" />
            <rect y="6" width="36" height="12" fill="#E00025" />
            <path d="M12,16 H24 L23,12 H21 V9 H19 V8 H17 V9 H15 V12 H13 Z" fill="#FFFFFF" />
          </>
        );
      case 'AED':
        return (
          <>
            <rect width="36" height="8" fill="#00732F" />
            <rect y="8" width="36" height="8" fill="#FFFFFF" />
            <rect y="16" width="36" height="8" fill="#000000" />
            <rect width="10" height="24" fill="#FF0000" />
          </>
        );
      case 'TRY':
        return (
          <>
            <rect width="36" height="24" fill="#E30A17" />
            <circle cx="14" cy="12" r="5" fill="#FFFFFF" />
            <circle cx="15.5" cy="12" r="4" fill="#E30A17" />
            <circle cx="21" cy="12" r="1.6" fill="#FFFFFF" />
          </>
        );
      case 'BRL':
        return (
          <>
            <rect width="36" height="24" fill="#009C3B" />
            <polygon points="18,3 32,12 18,21 4,12" fill="#FFDF00" />
            <circle cx="18" cy="12" r="4.5" fill="#002776" />
          </>
        );
      default:
        return (
          <>
            <rect width="36" height="24" fill="#64748B" />
            <text x="18" y="15" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="bold">
              {upper.slice(0, 3)}
            </text>
          </>
        );
    }
  };

  return (
    <div
      className={`relative overflow-hidden rounded-[8px] shadow-[0_2px_6px_rgba(30,41,59,0.16)] border border-white/80 shrink-0 ${className}`}
    >
      <svg viewBox="0 0 36 24" className="w-full h-full block" aria-hidden="true">
        {renderSvgContent()}
      </svg>
    </div>
  );
};
