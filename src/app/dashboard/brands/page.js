'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';
import { ChevronDown, ChevronRight, ArrowLeft, Loader2 } from 'lucide-react';
import '../dashboard.css';

export default function AllBrandsPage() {
  const [stats, setStats] = useState([]);
  const [separatedStats, setSeparatedStats] = useState([]);
  const [viewMode, setViewMode] = useState('parent');
  const [expandedBrand, setExpandedBrand] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBrandStats();
  }, []);

  const fetchBrandStats = async () => {
    try {
      const { data: allBrands } = await supabase
        .from('brands')
        .select('id, name, parent_id');

      const { data: itemsData } = await supabase
        .from('audit_items')
        .select('count, brand_id, brands ( name )');

      if (itemsData && allBrands) {
        const brandCounts = {};
        const separatedBrandCounts = {};

        itemsData.forEach(item => {
          const brandData = allBrands.find(b => b.id === item.brand_id) || {
            id: item.brand_id,
            name: item.brands?.name || 'Unknown',
            parent_id: null,
          };

          const targetBrandId = brandData.parent_id || brandData.id;
          const targetBrandName = allBrands.find(b => b.id === targetBrandId)?.name || brandData.name;

          if (!brandCounts[targetBrandName]) {
            brandCounts[targetBrandName] = { total: 0, subBrands: {} };
          }
          brandCounts[targetBrandName].total += item.count;

          if (brandData.parent_id) {
            brandCounts[targetBrandName].subBrands[brandData.name] =
              (brandCounts[targetBrandName].subBrands[brandData.name] || 0) + item.count;
          }

          const rawBrandName = brandData.name || 'Unknown';
          separatedBrandCounts[rawBrandName] = (separatedBrandCounts[rawBrandName] || 0) + item.count;
        });

        setStats(
          Object.entries(brandCounts)
            .map(([name, data]) => ({ name, count: data.total, subBrands: data.subBrands }))
            .sort((a, b) => b.count - a.count)
        );
        setSeparatedStats(
          Object.entries(separatedBrandCounts)
            .map(([name, count]) => ({ name, count, subBrands: {} }))
            .sort((a, b) => b.count - a.count)
        );
      }
    } catch (err) {
      console.error('Error fetching brand stats:', err);
    } finally {
      setLoading(false);
    }
  };

  const activeStats = viewMode === 'parent' ? stats : separatedStats;
  const maxCount = activeStats.length > 0 ? activeStats[0].count : 1;

  const handleToggleExpand = (brandName) => {
    setExpandedBrand(expandedBrand === brandName ? null : brandName);
  };

  if (loading) {
    return (
      <div className="dashboard-loading">
        <Loader2 size={40} style={{ animation: 'spin 1s linear infinite' }} />
        <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div className="dashboard-page">
      {/* Navigation */}
      <nav className="dashboard-nav">
        <div className="dashboard-nav-inner">
          <img
            src="/CINHorizontal.png"
            alt="Climate Intelligence Network"
            className="dashboard-nav-logo"
          />
        </div>
      </nav>

      <div className="dashboard-section">
        {/* Back link */}
        <Link
          href="/dashboard"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            color: 'var(--color-forest)',
            fontWeight: 600,
            fontSize: '0.875rem',
            textDecoration: 'none',
            marginBottom: 'var(--spacing-xl)',
          }}
        >
          <ArrowLeft size={15} />
          Back to Dashboard
        </Link>

        <p className="section-label">Brand Pollution Index</p>
        <h1 className="section-title">Full Brand Leaderboard</h1>
        <p className="section-subtitle">
          All brands ranked by total items counted across all cleanup events.
          {activeStats.length > 0 && ` ${activeStats.length} brands identified.`}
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
          {activeStats.map((brand, index) => {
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
                      ))}
                  </div>
                )}
              </div>
            );
          })}

          {activeStats.length === 0 && (
            <div className="gallery-empty">No brand data recorded yet.</div>
          )}
        </div>
      </div>
    </div>
  );
}
