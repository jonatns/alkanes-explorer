"use client";

interface HexagonLogoProps {
  size?: number;
  className?: string;
}

export default function HexagonLogo({
  size = 32,
  className = "",
}: HexagonLogoProps) {
  const points = "50,0 93.3,25 93.3,75 50,100 6.7,75 6.7,25";
  
  return (
    <div
      className={`relative ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        className="absolute inset-0"
      >
        {/* Outer glow */}
        <defs>
          <filter id={`glow-${size}`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id={`grad-${size}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#2dd4bf" />
            <stop offset="100%" stopColor="#0d9488" />
          </linearGradient>
        </defs>

        {/* Glow layer */}
        <polygon
          points={points}
          fill={`url(#grad-${size})`}
          opacity="0.2"
          filter={`url(#glow-${size})`}
        />

        {/* Main hexagon */}
        <polygon
          points={points}
          fill={`url(#grad-${size})`}
          className="drop-shadow-lg"
        />

        {/* Inner highlight */}
        <polygon
          points="50,15 78.3,31.25 78.3,68.75 50,85 21.7,68.75 21.7,31.25"
          fill={`url(#grad-${size})`}
          opacity="0.4"
        />
      </svg>

      {/* Center symbol (A) */}
      <div className="absolute inset-0 flex items-center justify-center">
        <span
          className="font-bold text-surface select-none"
          style={{ fontSize: size * 0.5, lineHeight: 1 }}
        >
          A
        </span>
      </div>
    </div>
  );
}
