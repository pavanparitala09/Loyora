import { useMemo } from 'react';
import { cn } from '@/lib/cn';

export interface SpinWheelSlice {
  id: string;
  label: string;
  color: string;
  probabilityWeight?: number;
  inventory?: number | null;
}

function getSliceTextColor(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#FFFFFF';
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#111111' : '#FFFFFF';
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeSlicePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

function truncateLabel(label: string, maxLen: number): string {
  const clean = label.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 1)).trim()}…`;
}

export function SpinWheel({
  prizes,
  rotationDeg = 0,
  isSpinning = false,
  size = 'md',
  showPointer = true,
  className,
}: {
  prizes: SpinWheelSlice[];
  rotationDeg?: number;
  isSpinning?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showPointer?: boolean;
  className?: string;
}) {
  const safePrizes = useMemo<SpinWheelSlice[]>(
    () =>
      prizes.length >= 2
        ? prizes
        : [
            { id: 'fallback_1', label: 'Prize 1', color: '#B8F000' },
            { id: 'fallback_2', label: 'Prize 2', color: '#1C1C1A' },
          ],
    [prizes],
  );

  const sliceAngle = 360 / safePrizes.length;
  const cx = 150;
  const cy = 150;
  const radius = 140;

  const sizeClass =
    size === 'xs'
      ? 'h-20 w-20'
      : size === 'sm'
        ? 'h-24 w-24'
        : size === 'lg'
          ? 'h-64 w-64 sm:h-72 sm:w-72'
          : 'h-48 w-48';

  const labelFontSize = safePrizes.length <= 4 ? 14 : safePrizes.length <= 8 ? 11.5 : 9.5;
  const maxChars = safePrizes.length <= 4 ? 14 : safePrizes.length <= 8 ? 12 : 10;

  return (
    <div className={cn('relative inline-flex items-center justify-center select-none', className)}>
      {showPointer && (
        <div
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute z-20 left-1/2 -translate-x-1/2',
            size === 'xs' || size === 'sm' ? '-top-1.5' : '-top-2.5',
          )}
        >
          <svg
            width={size === 'xs' || size === 'sm' ? 14 : 24}
            height={size === 'xs' || size === 'sm' ? 14 : 22}
            viewBox="0 0 24 22"
          >
            <path
              d="M12 22 L2 3 Q12 0 22 3 Z"
              fill="#111111"
              stroke="#FFFFFF"
              strokeWidth="2"
            />
          </svg>
        </div>
      )}

      <div
        className={cn('relative rounded-full shadow-lg', sizeClass)}
        style={{
          transform: `rotate(${rotationDeg}deg)`,
          transition: isSpinning
            ? 'transform 3.6s cubic-bezier(0.14, 0.85, 0.18, 1)'
            : 'transform 0.35s ease-out',
        }}
      >
        <svg viewBox="0 0 300 300" className="h-full w-full" role="img" aria-label="Prize wheel">
          <circle cx={cx} cy={cy} r={148} fill="#111111" />
          {safePrizes.map((prize, idx) => {
            const start = idx * sliceAngle;
            const end = start + sliceAngle;
            const mid = start + sliceAngle / 2;
            const textColor = getSliceTextColor(prize.color || '#8B5CF6');
            const outOfStock = prize.inventory === 0;
            return (
              <g key={prize.id || idx} opacity={outOfStock ? 0.45 : 1}>
                <path
                  d={describeSlicePath(cx, cy, radius, start, end)}
                  fill={prize.color || '#8B5CF6'}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                {size !== 'xs' && (
                  <g transform={`translate(${cx}, ${cy}) rotate(${mid - 90})`}>
                    <text
                      x={radius * 0.6}
                      y={0}
                      fill={textColor}
                      fontSize={labelFontSize}
                      fontWeight="700"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      style={{ fontFamily: "'Inter', system-ui, sans-serif" }}
                    >
                      {truncateLabel(prize.label || `Option ${idx + 1}`, maxChars)}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          {/* Center Hub */}
          <circle cx={cx} cy={cy} r={size === 'xs' ? 24 : 26} fill="#FFFFFF" stroke="#111111" strokeWidth="4" />
          <circle cx={cx} cy={cy} r={size === 'xs' ? 8 : 9} fill="#B8F000" stroke="#111111" strokeWidth="2.5" />
        </svg>
      </div>
    </div>
  );
}
