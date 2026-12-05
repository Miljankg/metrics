import { type ReactNode, useEffect, useRef, useState } from 'react';

/**
 * Content that rises, fades and un-blurs into place when it mounts (transitions.dev "Panel reveal",
 * src/transitions.css). Give it a `key` to reveal it again for new content.
 */
export function PanelReveal({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    void ref.current?.offsetWidth; // style the closed state first, so the open state transitions
    setOpen(true);
  }, []);
  return (
    <div ref={ref} data-open={open} className={`t-panel-slide ${className ?? ''}`}>
      {children}
    </div>
  );
}
