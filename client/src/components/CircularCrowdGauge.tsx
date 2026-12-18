interface CircularCrowdGaugeProps {
  activeCount: number;
  maxCapacity: number;
  occupancyPercent: number;
  status: 'QUIET' | 'MODERATE' | 'BUSY' | 'FULL';
  size?: 'sm' | 'lg';
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number,
): string {
  const start = polarToCartesian(cx, cy, radius, startDeg);
  const end = polarToCartesian(cx, cy, radius, endDeg);
  const largeArcFlag = endDeg - startDeg <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

const START_ANGLE = 150; // Bottom-left (8 o'clock)
const SWEEP_ANGLE = 240; // Open 120° at the bottom
const END_ANGLE = START_ANGLE + SWEEP_ANGLE; // 390° (Bottom-right)
const TICK_ANGLES = Array.from({ length: 25 }, (_, idx) => START_ANGLE + idx * 10);

export function CircularCrowdGauge({
  activeCount,
  maxCapacity,
  occupancyPercent,
  status,
  size = 'lg',
}: CircularCrowdGaugeProps) {
  const clamped = Math.min(100, Math.max(0, occupancyPercent));
  const cx = 80;
  const cy = 82;
  const radius = size === 'sm' ? 50 : 60;
  const strokeWidth = size === 'sm' ? 9.5 : 11.5;

  const arcLength = (SWEEP_ANGLE / 360) * 2 * Math.PI * radius;
  const strokeOffset = arcLength * (1 - clamped / 100);
  const trackPath = describeArc(cx, cy, radius, START_ANGLE, END_ANGLE);

  const tipAngle = START_ANGLE + (clamped / 100) * SWEEP_ANGLE;
  const tipPoint = polarToCartesian(cx, cy, radius, tipAngle);
  const isPeak = status === 'BUSY' || status === 'FULL';

  const gradId = `rpmArcGrad-${size}-${status}`;
  const glowId = `rpmGlow-${size}-${status}`;

  return (
    <div className="flex flex-col items-center">
      <div
        className={`relative flex shrink-0 items-center justify-center ${
          size === 'sm' ? 'h-40 w-44' : 'h-48 w-52'
        }`}
      >
        <div
          className={`pointer-events-none absolute inset-4 rounded-full blur-2xl transition-opacity duration-500 ${
            isPeak
              ? 'bg-red-600/25 opacity-100'
              : activeCount > 0
                ? 'bg-red-700/15 opacity-85'
                : 'bg-zinc-800/20 opacity-40'
          }`}
        />

        <svg className="h-full w-full overflow-visible" viewBox="0 0 160 150">
          <defs>
            <linearGradient id={gradId} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#991b1b" />
              <stop offset="40%" stopColor="#dc2626" />
              <stop offset="78%" stopColor="#ef4444" />
              <stop offset="100%" stopColor="#f97316" />
            </linearGradient>
            <filter id={glowId} x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="2.6" result="coloredBlur" />
              <feMerge>
                <feMergeNode in="coloredBlur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Radial RPM Tick Marks */}
          {TICK_ANGLES.map((deg, idx) => {
            const isMajor = idx % 6 === 0;
            const innerTick = polarToCartesian(cx, cy, radius - (isMajor ? 15 : 12), deg);
            const outerTick = polarToCartesian(cx, cy, radius - 7.5, deg);
            return (
              <line
                key={deg}
                x1={innerTick.x.toFixed(2)}
                y1={innerTick.y.toFixed(2)}
                x2={outerTick.x.toFixed(2)}
                y2={outerTick.y.toFixed(2)}
                stroke={isMajor ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.08)'}
                strokeWidth={isMajor ? 1.7 : 1.1}
                strokeLinecap="round"
              />
            );
          })}

          {/* Dark Carbon 240° Base Track */}
          <path
            d={trackPath}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />

          {/* Active Clockwise Fiery Racing-Red Arc */}
          <path
            d={trackPath}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={arcLength}
            strokeDashoffset={strokeOffset}
            filter={`url(#${glowId})`}
            className="transition-all duration-700 ease-out"
          />

          {/* Glowing Tip Marker at Exact Fill End */}
          <g filter={`url(#${glowId})`}>
            <circle
              cx={tipPoint.x}
              cy={tipPoint.y}
              r={size === 'sm' ? 4.2 : 4.8}
              fill={clamped >= 75 ? '#f97316' : clamped > 0 ? '#ef4444' : '#71717a'}
            />
            {clamped > 0 && (
              <circle
                cx={tipPoint.x}
                cy={tipPoint.y}
                r={size === 'sm' ? 1.8 : 2.1}
                fill="#ffffff"
              />
            )}
          </g>
        </svg>

        {/* Uncluttered Center Readout */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-2 text-center">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500 shadow-sm shadow-red-500/80" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-red-400">
              LIVE
            </span>
          </div>

          <div className="mt-0.5 flex items-baseline justify-center gap-1">
            <span
              className={`tabular-nums font-black tracking-tight text-white ${
                size === 'sm' ? 'text-2xl' : 'text-4xl'
              }`}
            >
              {activeCount}
            </span>
            <span
              className={`tabular-nums font-semibold text-zinc-400 ${
                size === 'sm' ? 'text-xs' : 'text-sm'
              }`}
            >
              / {maxCapacity}
            </span>
          </div>

          <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
            active
          </span>
        </div>
      </div>
    </div>
  );
}
