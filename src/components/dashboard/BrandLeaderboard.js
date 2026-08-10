'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronRight } from 'lucide-react';

export default function BrandLeaderboard({ stats, separatedStats }) {
  const [viewMode, setViewMode] = useState('parent');
  const [expandedBrand, setExpandedBrand] = useState(null);

  const DISPLAY_LIMIT = 10;
  const activeStats = viewMode === 'parent' ? stats : separatedStats;
  const displayedStats = activeStats.slice(0, DISPLAY_LIMIT);
  const maxCount = activeStats.length > 0 ? activeStats[0].count : 1;
  const hasMore = activeStats.length > DISPLAY_LIMIT;

  const handleToggleExpand = (brandName) => {
    setExpandedBrand(expandedBrand === brandName ? null : brandName);
  };

  return (
    <div className="dashboard-section">
      <p className="section-label">Brand Pollution Index</p>
      <h2 className="section-title">Top Brands Found</h2>
      <p className="section-subtitle">
        Brands ranked by total items counted across all cleanup events.
        Parent brands aggregate counts from all their sub-brands.
      </p>

      <div className="view-toggle">
        <button
          className={viewMode === 'parent' ? 'active' : ''}
          onClick={() => { setViewMode('parent'); setExpandedBrand(null); }}
        >
          Parent Brands
        </button>
        <button
          className={viewMode === 'separated' ? 'active' : ''}
          onClick={() => { setViewMode('separated'); setExpandedBrand(null); }}
        >
          All Brands
        </button>
      </div>

      <div className="leaderboard-list">
        {displayedStats.map((brand, index) => {
          const hasSubBrands = viewMode === 'parent'
            && brand.subBrands
            && Object.keys(brand.subBrands).length > 0;
          const isExpanded = expandedBrand === brand.name;
          const barWidth = maxCount > 0 ? (brand.count / maxCount) * 100 : 0;

          return (
            <div key={brand.name}>
              <div
                className={`leaderboard-item ${index === 0 ? 'top-1' : ''}`}
                onClick={() => hasSubBrands && handleToggleExpand(brand.name)}
                style={{ cursor: hasSubBrands ? 'pointer' : 'default' }}
              >
                <span className={`leaderboard-rank ${index < 3 ? 'top-3' : ''}`}>
                  {index + 1}
                </span>
                <span className="leaderboard-name">
                  {hasSubBrands && (
                    isExpanded
                      ? <ChevronDown size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                      : <ChevronRight size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                  )}
                  {brand.name}
                </span>
                <div className="leaderboard-bar-track">
                  <div
                    className="leaderboard-bar-fill"
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
                <span className="leaderboard-count">{brand.count.toLocaleString()}</span>
              </div>

              {hasSubBrands && isExpanded && (
                <div className="sub-brands-panel">
                  {Object.entries(brand.subBrands)
                    .sort(([, a], [, b]) => b - a)
                    .map(([subName, subCount]) => (
                      <div className="sub-brand-row" key={subName}>
                        <span>{subName}</span>
                        <span className="sub-brand-count">{subCount.toLocaleString()}</span>
                      </div>
                    ))
                  }
                </div>
              )}
            </div>
          );
        })}

        {activeStats.length === 0 && (
          <div className="gallery-empty">No brand data recorded yet.</div>
        )}
      </div>

      {hasMore && (
        <div style={{ marginTop: 'var(--spacing-lg)', display: 'flex', justifyContent: 'center' }}>
          <Link
            href="/dashboard/brands"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.6rem 1.5rem',
              border: '1px solid var(--color-deep-iris)',
              borderRadius: 'var(--border-radius-sm)',
              color: 'var(--color-deep-iris)',
              fontWeight: 600,
              fontSize: '0.9rem',
              textDecoration: 'none',
              transition: 'background 0.2s ease, color 0.2s ease',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background = 'var(--color-deep-iris)';
              e.currentTarget.style.color = 'white';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = '';
              e.currentTarget.style.color = 'var(--color-deep-iris)';
            }}
          >
            View all {activeStats.length} brands →
          </Link>
        </div>
      )}
    </div>
  );
}
