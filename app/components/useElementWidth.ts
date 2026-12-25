import { useEffect, useRef, useState, type RefObject } from "react";

/**
 * Width of an element in pixels, kept up to date. Charts are drawn at their
 * real size with it, so their labels stay readable on a phone instead of
 * shrinking with the picture.
 */
export function useElementWidth<T extends HTMLElement>(initial: number): [RefObject<T>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.round(entry.contentRect.width);
      if (next > 0) setWidth(next);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}
