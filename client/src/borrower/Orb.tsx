import { useEffect, useRef } from 'react';
import { Icon } from '../components/Icon';
import type { OrbState } from './flow';

// The voice orb. Its marigold rings follow the live microphone level while the borrower speaks.
// The level is written straight to a CSS variable, so 60 updates a second never re-render React.
export function Orb({ state, label, meterLive, bindLevel }: {
  state: OrbState;
  label: string;
  meterLive: boolean;
  bindLevel: (sink: ((level: number) => void) | null) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    bindLevel((lvl) => ref.current?.style.setProperty('--lvl', lvl.toFixed(3)));
    return () => bindLevel(null);
  }, [bindLevel]);

  const glyph = state === 'speaking' ? 'speaker' : state === 'thinking' ? 'dots' : 'mic';
  return (
    <>
      <div ref={ref} className={`orb${meterLive ? '' : ' no-meter'}`} data-state={state} aria-hidden="true">
        <span className="ring r3" /><span className="ring r2" /><span className="ring r1" />
        <span className="spin" />
        <span className="core"><Icon name={glyph} /></span>
      </div>
      <p className="orb-label" role="status">{label}</p>
    </>
  );
}
