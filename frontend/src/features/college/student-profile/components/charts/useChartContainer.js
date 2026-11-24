import { useRef, useState, useLayoutEffect } from "react";

/**
 * Custom hook to measure container DOM width and height before mounting ResponsiveContainer.
 * Guarantees width > 0 and height > 0 so Recharts never throws the -1 warning:
 * "The width(-1) and height(-1) of chart should be greater than 0, please check the style of container..."
 */
export const useChartContainer = () => {
  const containerRef = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0, isReady: false });

  useLayoutEffect(() => {
    if (!containerRef.current) return;

    const measure = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setSize({
            width: Math.floor(rect.width),
            height: Math.floor(rect.height),
            isReady: true,
          });
        }
      }
    };

    measure();

    let observer;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const { width, height } = entry.contentRect;
          if (width > 0 && height > 0) {
            setSize({
              width: Math.floor(width),
              height: Math.floor(height),
              isReady: true,
            });
          }
        }
      });
      observer.observe(containerRef.current);
    }

    const raf = requestAnimationFrame(measure);

    return () => {
      cancelAnimationFrame(raf);
      if (observer) observer.disconnect();
    };
  }, []);

  return [containerRef, size];
};

export default useChartContainer;

