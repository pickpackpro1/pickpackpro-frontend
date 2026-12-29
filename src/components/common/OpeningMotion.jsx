import { useEffect, useState, useSyncExternalStore } from 'react';
import { closeOpening, getOpening, subscribeToOpening } from '../../utils/opening';

const PARCEL_EVERY_MS = 130;
const LAND_MS = 260;
const SEAL_MS = 720;
const LEAVE_MS = 350;
const PARCELS = [
  { x: 76, size: 26, color: '#ffffff' },
  { x: 122, size: 30, color: '#6f93e8' },
  { x: 98, size: 22, color: '#ffc59b' },
  { x: 136, size: 24, color: '#ffffff' },
  { x: 66, size: 28, color: '#6f93e8' },
];

const Motion = ({ opening }) => {
  const [parcels, setParcels] = useState(0);
  const [phase, setPhase] = useState('packing');
  const { done, total, isFinished } = opening;
  const target = isFinished ? Math.max(total, 1) : done;
  const isPacked = isFinished && parcels >= target;

  useEffect(() => {
    if (parcels >= target) return undefined;
    const timer = window.setTimeout(() => setParcels((count) => count + 1), PARCEL_EVERY_MS);
    return () => window.clearTimeout(timer);
  }, [parcels, target]);

  useEffect(() => {
    if (!isPacked) return undefined;
    const timers = [
      // Lets the last parcel land before the box closes.
      window.setTimeout(() => setPhase('sealing'), LAND_MS),
      window.setTimeout(() => setPhase('leaving'), LAND_MS + SEAL_MS),
      window.setTimeout(closeOpening, LAND_MS + SEAL_MS + LEAVE_MS),
    ];
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [isPacked]);

  const progress = total ? Math.min(1, parcels / total) : 0;

  return (
    <div className={`opening-motion is-${phase}`} role="status" aria-label="Opening PickPackPro" onPointerDown={closeOpening}>
      <div className="opening-stage">
        <svg viewBox="0 0 220 210" className="opening-box" aria-hidden="true">
          <ellipse className="opening-shadow" cx="110" cy="198" rx="74" ry="6" />
          <rect x="44" y="84" width="132" height="30" fill="#8f3a00" />
          {Array.from({ length: parcels }, (_, index) => {
            const { x, size, color } = PARCELS[index % PARCELS.length];
            return (
              <g key={index} className="opening-parcel">
                <rect x={x} y={116 - size} width={size} height={size} rx="3" fill={color} />
                <rect x={x + size / 2 - 2} y={116 - size} width="4" height={size} fill="#132347" opacity="0.16" />
              </g>
            );
          })}
          <rect x="44" y="110" width="132" height="84" rx="4" fill="#ff6900" />
          <rect x="44" y="110" width="132" height="7" fill="#132347" opacity="0.12" />
          <rect className="opening-flap opening-flap-left" x="44" y="84" width="66" height="30" fill="#ff8c3a" />
          <rect className="opening-flap opening-flap-right" x="110" y="84" width="66" height="30" fill="#ff8c3a" />
          <rect className="opening-tape" x="102" y="84" width="16" height="50" fill="#ffe1cb" />
          <g className="opening-label">
            <rect x="84" y="142" width="52" height="38" rx="5" fill="#ffffff" />
            <path className="opening-tick" d="M99 161 l8 8 l15 -16" fill="none" stroke="#16a34a" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
        <img src="/images/ppp-orange-logo-wide (1).webp" alt="" className="opening-logo" />
        <div className="opening-track">
          <div className="opening-fill" style={{ transform: `scaleX(${progress})` }} />
        </div>
      </div>
    </div>
  );
};

const OpeningMotion = () => {
  const opening = useSyncExternalStore(subscribeToOpening, getOpening);
  return opening.isOpen ? <Motion opening={opening} /> : null;
};

export default OpeningMotion;
