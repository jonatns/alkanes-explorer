"use client";

interface HexagonBadgeProps {
  text: string;
  size?: number;
  className?: string;
}

export default function HexagonBadge({
  text,
  size = 56,
  className = "",
}: HexagonBadgeProps) {
  const points = "50,0 93.3,25 93.3,75 50,100 6.7,75 6.7,25";
  const uniqueId = `hex-${text.replace(/[^a-zA-Z0-9]/g, "-")}`;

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
        <defs>
          <linearGradient
            id={`grad-${uniqueId}`}
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#0d9488" stopOpacity="0.15" />
          </linearGradient>
        </defs>

        {/* Background hexagon */}
        <polygon points={points} fill={`url(#grad-${uniqueId})`} />

        {/* Border */}
        <polygon
          points={points}
          fill="none"
          stroke="#14b8a6"
          strokeWidth="1.5"
          opacity="0.3"
        />
      </svg>

      {/* Text */}
      <div className="absolute inset-0 flex items-center justify-center">
        <span
          className="font-bold text-alkane-400 select-none text-center px-1"
          style={{
            fontSize: size * 0.22,
            lineHeight: 1.1,
            maxWidth: size * 0.8,
          }}
        >
          {text}
        </span>
      </div>
    </div>
  );
}

