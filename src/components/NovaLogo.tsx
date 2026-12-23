import React from 'react';

interface NovaLogoProps {
  className?: string;
  size?: number;
}

export const NovaLogo: React.FC<NovaLogoProps> = ({
  className = '',
  size = 34,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="novaShieldStroke"
          x1="6"
          y1="4"
          x2="34"
          y2="36"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
        <linearGradient
          id="novaShieldFill"
          x1="8"
          y1="4"
          x2="32"
          y2="36"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0F2347" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#061024" stopOpacity="0.98" />
        </linearGradient>
        <linearGradient
          id="novaBoltFill"
          x1="14"
          y1="9"
          x2="27"
          y2="30"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="100%" stopColor="#3B82F6" />
        </linearGradient>
      </defs>

      {/* Outer shield silhouette */}
      <path
        d="M20 3.5L33.5 8.8V19.6C33.5 27.6 27.7 33.7 20 36.5C12.3 33.7 6.5 27.6 6.5 19.6V8.8L20 3.5Z"
        fill="url(#novaShieldFill)"
        stroke="url(#novaShieldStroke)"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Inner hairline bevel */}
      <path
        d="M20 6.8L30.2 10.9V19.4C30.2 25.6 25.8 30.5 20 32.9C14.2 30.5 9.8 25.6 9.8 19.4V10.9L20 6.8Z"
        stroke="#38BDF8"
        strokeOpacity="0.18"
        strokeWidth="1"
        strokeLinejoin="round"
      />

      {/* Lightning bolt core */}
      <path
        d="M21.9 10.2L13.5 21.1H19.4L17.9 29.8L26.5 18.6H20.5L21.9 10.2Z"
        fill="url(#novaBoltFill)"
        stroke="#E0F2FE"
        strokeOpacity="0.45"
        strokeWidth="0.6"
        strokeLinejoin="round"
      />
    </svg>
  );
};
