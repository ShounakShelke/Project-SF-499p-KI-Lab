import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

/**
 * Stacked Project SF 499p / KI-Studio mark:
 *   -----------------
 *   PROJECT (small)
 *   SF 499p (large reddish-gold metallic texture)
 *   _________________
 *   KI-Studio (smaller gold-blueish gradient)
 *   -----------------
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 48, className }) => {
  return (
    <img
      src="./icons/logo.png"
      alt="Project SF 499p KI-Studio"
      width={size}
      height={size}
      className={className}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: `${Math.round(size * 0.22)}px`,
        display: 'block',
        flexShrink: 0,
        objectFit: 'cover',
        boxShadow: '0 6px 18px rgba(0, 0, 0, 0.32)',
      }}
    />
  );
};
