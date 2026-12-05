import { useEffect, useState } from 'react';

/** 270° arc. 0° is 12 o’clock, clockwise. Gap is centered at 6 o’clock. */
function arc(cx: number, cy: number, r: number, start: number, end: number): string {
  const point = (deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  };
  const [x1, y1] = point(start);
  const [x2, y2] = point(end);
  const large = end - start > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/** 7:30, then clockwise over 12 to 4:30. */
const START = 225;
const SWEEP = 270;

export function ProteinGauge({
  grams,
  target,
  size = 168,
}: {
  grams: number;
  target: number;
  size?: number;
}) {
  const ratio = target <= 0 ? 0 : Math.max(0, grams / target);
  const capped = Math.min(1, ratio);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(capped));
    return () => cancelAnimationFrame(frame);
  }, [capped]);
  const complete = grams >= target && target > 0;
  const length = 2 * Math.PI * 46 * (SWEEP / 360);
  return (
    <div className={['gauge', size < 120 ? 'gauge-sm' : '', complete ? 'is-complete' : ''].filter(Boolean).join(' ')} style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" role="img" aria-label={`${Math.round(grams)} grams of ${target} gram protein target${complete ? ', target hit' : ''}`}>
        <path className="gauge-track" d={arc(60, 60, 46, START, START + SWEEP)} pathLength={length} />
        <path
          className="gauge-value"
          d={arc(60, 60, 46, START, START + SWEEP)}
          pathLength={length}
          strokeDasharray={`${length} ${length}`}
          strokeDashoffset={length * (1 - shown)}
        />
      </svg>
      <div className="gauge-readout">
        <strong>{Math.round(grams)}g</strong>
        <span>of {target}g</span>
      </div>
    </div>
  );
}
