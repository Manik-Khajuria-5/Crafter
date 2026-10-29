import { useEffect, useRef, useState, type FocusEvent, type PointerEvent } from "react";

export function useAutoplay(count: number) {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false);
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting ?? false), { threshold: 0.3 });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return {
    active,
    setActive,
    next: () => setActive((index) => (index + 1) % count),
    playing,
    running: playing && visible && !held,
    setPlaying,
    hold: {
      ref,
      onPointerEnter: (event: PointerEvent) => setHeld(event.pointerType === "mouse"),
      onPointerLeave: () => setHeld(false),
      onFocus: (event: FocusEvent) => setHeld(event.target.matches(":focus-visible")),
      onBlur: () => setHeld(false),
    },
  };
}
