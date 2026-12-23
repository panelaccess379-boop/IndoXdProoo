import React from 'react';
import { CountryCode } from '../types/vpn';

interface CountryFlagProps {
  code: CountryCode;
  className?: string;
}

export const CountryFlag: React.FC<CountryFlagProps> = ({
  code,
  className = 'w-6 h-4 rounded-[3px] shrink-0 overflow-hidden',
}) => {
  const renderFlag = () => {
    switch (code) {
      case 'US':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#FFFFFF" />
            <rect y="0" width="24" height="1.23" fill="#B22234" />
            <rect y="2.46" width="24" height="1.23" fill="#B22234" />
            <rect y="4.92" width="24" height="1.23" fill="#B22234" />
            <rect y="7.38" width="24" height="1.23" fill="#B22234" />
            <rect y="9.84" width="24" height="1.23" fill="#B22234" />
            <rect y="12.3" width="24" height="1.23" fill="#B22234" />
            <rect y="14.77" width="24" height="1.23" fill="#B22234" />
            <rect width="10" height="8.6" fill="#3C3B6E" />
            <circle cx="2" cy="1.8" r="0.5" fill="#fff" />
            <circle cx="4.2" cy="1.8" r="0.5" fill="#fff" />
            <circle cx="6.4" cy="1.8" r="0.5" fill="#fff" />
            <circle cx="8.4" cy="1.8" r="0.5" fill="#fff" />
            <circle cx="3.1" cy="3.5" r="0.5" fill="#fff" />
            <circle cx="5.3" cy="3.5" r="0.5" fill="#fff" />
            <circle cx="7.4" cy="3.5" r="0.5" fill="#fff" />
            <circle cx="2" cy="5.2" r="0.5" fill="#fff" />
            <circle cx="4.2" cy="5.2" r="0.5" fill="#fff" />
            <circle cx="6.4" cy="5.2" r="0.5" fill="#fff" />
            <circle cx="8.4" cy="5.2" r="0.5" fill="#fff" />
            <circle cx="3.1" cy="6.9" r="0.5" fill="#fff" />
            <circle cx="5.3" cy="6.9" r="0.5" fill="#fff" />
            <circle cx="7.4" cy="6.9" r="0.5" fill="#fff" />
          </svg>
        );
      case 'GB':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#012169" />
            <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="3.2" />
            <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.4" />
            <rect x="9.5" width="5" height="16" fill="#FFFFFF" />
            <rect y="5.5" width="24" height="5" fill="#FFFFFF" />
            <rect x="10.6" width="2.8" height="16" fill="#C8102E" />
            <rect y="6.6" width="24" height="2.8" fill="#C8102E" />
          </svg>
        );
      case 'IN':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="5.34" fill="#FF9933" />
            <rect y="5.33" width="24" height="5.34" fill="#FFFFFF" />
            <rect y="10.66" width="24" height="5.34" fill="#138808" />
            <circle cx="12" cy="8" r="1.9" fill="none" stroke="#000080" strokeWidth="0.6" />
            <circle cx="12" cy="8" r="0.45" fill="#000080" />
          </svg>
        );
      case 'DE':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="5.34" fill="#111111" />
            <rect y="5.33" width="24" height="5.34" fill="#DD0000" />
            <rect y="10.66" width="24" height="5.34" fill="#FFCE00" />
          </svg>
        );
      case 'SG':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="8" fill="#EF3340" />
            <rect y="8" width="24" height="8" fill="#FFFFFF" />
            <circle cx="6.2" cy="4" r="2.5" fill="#FFFFFF" />
            <circle cx="7.2" cy="4" r="2.1" fill="#EF3340" />
            <circle cx="8.6" cy="2.6" r="0.4" fill="#FFFFFF" />
            <circle cx="9.7" cy="3.6" r="0.4" fill="#FFFFFF" />
            <circle cx="9.2" cy="5" r="0.4" fill="#FFFFFF" />
            <circle cx="7.8" cy="5" r="0.4" fill="#FFFFFF" />
            <circle cx="7.4" cy="3.6" r="0.4" fill="#FFFFFF" />
          </svg>
        );
      case 'JP':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#FFFFFF" />
            <circle cx="12" cy="8" r="4.4" fill="#BC002D" />
          </svg>
        );
      case 'CA':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#FFFFFF" />
            <rect width="6" height="16" fill="#D52B1E" />
            <rect x="18" width="6" height="16" fill="#D52B1E" />
            <path
              d="M12 3.3L12.9 6.1L14.5 5.4L13.7 7.9L15.8 7.5L14.9 9L15.5 9.6L12.5 10.6V12.7H11.5V10.6L8.5 9.6L9.1 9L8.2 7.5L10.3 7.9L9.5 5.4L11.1 6.1L12 3.3Z"
              fill="#D52B1E"
            />
          </svg>
        );
      case 'FR':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="8" height="16" fill="#002395" />
            <rect x="8" width="8" height="16" fill="#FFFFFF" />
            <rect x="16" width="8" height="16" fill="#ED2939" />
          </svg>
        );
      case 'NL':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="5.34" fill="#AE1C28" />
            <rect y="5.33" width="24" height="5.34" fill="#FFFFFF" />
            <rect y="10.66" width="24" height="5.34" fill="#21468B" />
          </svg>
        );
      case 'AU':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full block" aria-hidden="true">
            <rect width="24" height="16" fill="#012169" />
            <g transform="scale(0.5)">
              <rect width="24" height="16" fill="#012169" />
              <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="3.2" />
              <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.4" />
              <rect x="9.5" width="5" height="16" fill="#FFFFFF" />
              <rect y="5.5" width="24" height="5" fill="#FFFFFF" />
              <rect x="10.6" width="2.8" height="16" fill="#C8102E" />
              <rect y="6.6" width="24" height="2.8" fill="#C8102E" />
            </g>
            <circle cx="6.2" cy="12" r="1.25" fill="#FFFFFF" />
            <circle cx="17.8" cy="4.2" r="0.8" fill="#FFFFFF" />
            <circle cx="15.3" cy="7.6" r="0.8" fill="#FFFFFF" />
            <circle cx="19.9" cy="7.2" r="0.8" fill="#FFFFFF" />
            <circle cx="17.6" cy="11.8" r="0.85" fill="#FFFFFF" />
            <circle cx="19" cy="9.4" r="0.45" fill="#FFFFFF" />
          </svg>
        );
    }
  };

  return (
    <span
      className={`inline-flex items-center justify-center ring-1 ring-white/15 ${className}`}
      role="img"
      aria-label={`${code} flag`}
    >
      {renderFlag()}
    </span>
  );
};
