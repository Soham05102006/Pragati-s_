import React, { useEffect, useState, useRef } from "react";

export default function CountUpNumber({ end = 0, duration = 1.2, separator = "," }) {
  const [displayValue, setDisplayValue] = useState(0);
  const prevEndRef = useRef(0);
  const target = typeof end === "number" ? end : parseInt(end, 10) || 0;

  useEffect(() => {
    let startTime = null;
    let animFrame = null;
    const startVal = prevEndRef.current;
    const diff = target - startVal;

    const animate = (currentTime) => {
      if (!startTime) startTime = currentTime;
      const elapsed = (currentTime - startTime) / 1000;
      const progress = Math.min(elapsed / duration, 1);

      // easeOutCubic
      const ease = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startVal + diff * ease);

      setDisplayValue(current);

      if (progress < 1) {
        animFrame = requestAnimationFrame(animate);
      } else {
        prevEndRef.current = target;
      }
    };

    animFrame = requestAnimationFrame(animate);

    return () => {
      if (animFrame) cancelAnimationFrame(animFrame);
    };
  }, [target, duration]);

  const formatted = separator ? displayValue.toLocaleString() : displayValue;
  return <span>{formatted}</span>;
}

