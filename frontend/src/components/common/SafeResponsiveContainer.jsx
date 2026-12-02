import { useLayoutEffect, useRef, useState } from "react";
import { ResponsiveContainer } from "recharts";

/**
 * Delays mounting Recharts ResponsiveContainer until the host container has
 * non-zero layout dimensions, preventing width(-1) / height(-1) console warnings.
 */
export default function SafeResponsiveContainer({
  children,
  className = "w-full h-full",
  style,
  minWidth = 1,
  minHeight = 1,
  ...rest
}) {
  const containerRef = useRef(null);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const checkSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setReady(true);
      }
    };

    checkSize();

    let observer;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          if (entry.contentRect.width > 0 && entry.contentRect.height > 0) {
            setReady(true);
            break;
          }
        }
      });
      observer.observe(el);
    }

    const raf = requestAnimationFrame(checkSize);
    return () => {
      cancelAnimationFrame(raf);
      if (observer) observer.disconnect();
    };
  }, []);

  return (
    <div ref={containerRef} className={className} style={{ minWidth: 0, ...style }}>
      {ready ? (
        <ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={minWidth}
          minHeight={minHeight}
          {...rest}
        >
          {children}
        </ResponsiveContainer>
      ) : null}
    </div>
  );
}
