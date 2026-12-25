import type { AllocationCategory } from '../types';
import { formatDurationShort } from '../utils/time';

export function AllocationDonut({
  allocations,
  actualByModeMs,
  size = 200,
}: {
  allocations: AllocationCategory[];
  actualByModeMs?: Record<string, number>;
  size?: number;
}) {
  const sorted = [...allocations].sort((a, b) => a.order - b.order);
  const totalTargetHours = sorted.reduce((s, a) => s + a.hours, 0);
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  const totalActualMs = actualByModeMs
    ? Object.values(actualByModeMs).reduce((s, v) => s + v, 0)
    : 0;

  let cumulativeFraction = 0;
  const segments = sorted.map((cat) => {
    const frac = Math.max(0, cat.hours / 24);
    const dashLen = frac * circumference;
    const offset = -cumulativeFraction * circumference;
    cumulativeFraction += frac;
    return { cat, dashLen, offset };
  });

  const remainingHours = Math.max(0, 24 - totalTargetHours);

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="currentColor"
          className="text-[#e4ecef] dark:text-[#1e2e3a]"
          strokeWidth={strokeWidth}
        />
        {segments.map(({ cat, dashLen, offset }) => (
          <circle
            key={cat.id}
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={cat.color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${Math.max(0, dashLen - 1.5)} ${circumference}`}
            strokeDashoffset={offset}
            strokeLinecap="butt"
          >
            <title>
              {cat.name}: Target {cat.hours} jam
              {actualByModeMs?.[cat.id] ? ` · Aktual ${formatDurationShort(actualByModeMs[cat.id])}` : ''}
            </title>
          </circle>
        ))}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
        <span className="font-display text-2xl font-bold tabular-nums text-[#14232c] dark:text-[#e8eef2]">
          {actualByModeMs ? formatDurationShort(totalActualMs) : `${totalTargetHours.toFixed(totalTargetHours % 1 ? 1 : 0)}j`}
        </span>
        <span className="text-xs text-[#526673] dark:text-[#9fb2be] mt-0.5">
          {actualByModeMs
            ? 'Tercatat hari ini'
            : remainingHours > 0.01
              ? `Sisa ${remainingHours.toFixed(1)} jam`
              : 'Penuh 24 jam'}
        </span>
      </div>
    </div>
  );
}

export function AllocationTimelineBar({
  allocations,
  showLabels = true,
}: {
  allocations: AllocationCategory[];
  showLabels?: boolean;
}) {
  const sorted = [...allocations].sort((a, b) => a.order - b.order);
  const total = sorted.reduce((s, a) => s + a.hours, 0);
  const unallocated = Math.max(0, 24 - total);

  return (
    <div className="space-y-3">
      <div className="w-full h-5 rounded-xl overflow-hidden flex bg-[#e4ecef] dark:bg-[#1e2e3a] gap-[1px]">
        {sorted.map((cat) => {
          const widthPct = (cat.hours / 24) * 100;
          if (widthPct <= 0) return null;
          return (
            <div
              key={cat.id}
              style={{ width: `${widthPct}%`, backgroundColor: cat.color }}
              title={`${cat.name}: ${cat.hours} jam (${Math.round(widthPct)}%)`}
              className="h-full transition-all duration-300"
            />
          );
        })}
        {unallocated > 0.01 && (
          <div
            style={{ width: `${(unallocated / 24) * 100}%` }}
            title={`Belum dialokasikan: ${unallocated.toFixed(1)} jam`}
            className="h-full bg-transparent"
          />
        )}
      </div>
      {showLabels && (
        <div className="flex items-center justify-between text-[11px] text-[#6c808c] tabular-nums">
          <span>0j</span>
          <span>6j</span>
          <span>12j</span>
          <span>18j</span>
          <span>24j</span>
        </div>
      )}
    </div>
  );
}
