'use client';

import { useEffect, useRef, useState } from 'react';

function AnimatedNumber({ target, duration = 1200 }) {
  const [value, setValue] = useState(0);
  const ref = useRef(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (hasAnimated.current || target === 0) {
      setValue(target);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasAnimated.current) {
          hasAnimated.current = true;
          const startTime = performance.now();
          const animate = (now) => {
            const elapsed = now - startTime;
            const progress = Math.min(elapsed / duration, 1);
            // Ease-out cubic
            const eased = 1 - Math.pow(1 - progress, 3);
            setValue(Math.round(eased * target));
            if (progress < 1) {
              requestAnimationFrame(animate);
            }
          };
          requestAnimationFrame(animate);
        }
      },
      { threshold: 0.3 }
    );

    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [target, duration]);

  return <span ref={ref}>{value.toLocaleString()}</span>;
}

export default function StatsHero({ totalItems, totalEvents, totalTeams, totalBrands }) {
  return (
    <section className="dashboard-hero">
      <div className="hero-inner">
        <p className="hero-eyebrow">Track The Trash</p>
        <h1 className="hero-title">
          Data <span className="accent">Dashboard</span>
        </h1>
        <p className="hero-desc">
          Real-time data from community cleanup events — tracking brand
          pollution to build the case for corporate accountability.
        </p>

        <div className="stats-row">
          <div className="stat-card">
            <div className="stat-value">
              <AnimatedNumber target={totalItems} />
            </div>
            <div className="stat-label">Items Counted</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">
              <AnimatedNumber target={totalEvents} />
            </div>
            <div className="stat-label">Cleanup Events</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">
              <AnimatedNumber target={totalTeams} />
            </div>
            <div className="stat-label">Teams</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">
              <AnimatedNumber target={totalBrands} />
            </div>
            <div className="stat-label">Brands Identified</div>
          </div>
        </div>
      </div>
    </section>
  );
}
