import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Measures an element before the first paint, and again whenever it resizes.
 * The element must be rendered from the start, since the ref is read on mount.
 * @returns {[import('react').RefObject, { width: number, height: number }]}
 */
export const useElementSize = () => {
  const ref = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const element = ref.current;
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, size];
};
