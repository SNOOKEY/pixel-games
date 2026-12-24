import React, { useRef, useState } from 'react';

interface LiquidGlassBackdropProps {
  showWatermark?: boolean;
}

export const LiquidGlassBackdrop: React.FC<LiquidGlassBackdropProps> = ({
  showWatermark = true,
}) => {
  const [pos, setPos] = useState({ x: 78, y: 24 });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, startX: 0, startY: 0, origX: 78, origY: 24 });

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = ((e.clientX - dragRef.current.startX) / window.innerWidth) * 100;
    const dy = ((e.clientY - dragRef.current.startY) / window.innerHeight) * 100;
    setPos({
      x: Math.max(8, Math.min(92, dragRef.current.origX + dx)),
      y: Math.max(10, Math.min(90, dragRef.current.origY + dy)),
    });
  };

  const onPointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <div className="liquid-backdrop" aria-hidden="true">
      <svg className="liquid-svg-defs">
        <defs>
          <filter id="liquid-glass-refract" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.015 0.02"
              numOctaves="2"
              seed="7"
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="28"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      <img
        src="https://assets.aceternity.com/screenshots/colourful-office.webp"
        alt=""
        className="liquid-bg-image"
        draggable={false}
      />
      <div className="liquid-bg-scrim" />

      {showWatermark && (
        <div className="liquid-bg-typography">
          <span>BEND THE LIGHT // 光を曲げろ</span>
          <div className="liquid-dot-grid">
            {Array.from({ length: 36 }).map((_, i) => (
              <span key={i} />
            ))}
          </div>
        </div>
      )}

      <div
        className="liquid-glass-orb"
        style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        title="Drag Liquid Glass"
      />
    </div>
  );
};
