'use client';

import { useState, useMemo } from 'react';
import Image from 'next/image';
import { X, Search } from 'lucide-react';

// Helper for deterministic pseudo-random values [0, 1) based on a string seed
const getSeedRandom = (str) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return (step = 1) => {
    const x = Math.sin(hash + step * 101.3) * 10000;
    return x - Math.floor(x);
  };
};

// Organic scattered coordinates for up to 10 brand clusters (x%, y%)
const SCATTER_POSITIONS_10 = [
  { x: '24%', y: '14%' },
  { x: '72%', y: '16%' },
  { x: '48%', y: '36%' },
  { x: '18%', y: '46%' },
  { x: '82%', y: '44%' },
  { x: '35%', y: '68%' },
  { x: '66%', y: '66%' },
  { x: '14%', y: '84%' },
  { x: '86%', y: '82%' },
  { x: '50%', y: '90%' },
];

export default function PhotoGallery({ photos, brands }) {
  const [selectedBrand, setSelectedBrand] = useState('all');
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Build brand lookup map
  const brandMap = useMemo(() => {
    const map = {};
    if (brands) {
      brands.forEach(b => { map[b.id] = b; });
    }
    return map;
  }, [brands]);

  // Get list of parent brands that actually have photos (or have sub-brands with photos)
  const brandsWithPhotos = useMemo(() => {
    const brandIdsWithPhotos = new Set();
    photos.forEach(p => {
      if (p.brand_id) brandIdsWithPhotos.add(p.brand_id);
    });

    return brands.filter(b => {
      if (b.parent_id) return false;
      if (brandIdsWithPhotos.has(b.id)) return true;
      const childrenIds = brands.filter(child => child.parent_id === b.id).map(child => child.id);
      return childrenIds.some(id => brandIdsWithPhotos.has(id));
    }).sort((a, b) => a.name.localeCompare(b.name));
  }, [photos, brands]);

  // Filter the chips based on search query
  const filteredChips = useMemo(() => {
    if (!searchQuery.trim()) return brandsWithPhotos;
    const lowerQuery = searchQuery.toLowerCase();
    return brandsWithPhotos.filter(b => b.name.toLowerCase().includes(lowerQuery));
  }, [brandsWithPhotos, searchQuery]);

  // Filter photos by selected brand (including sub-brands when a parent is selected)
  const filteredPhotos = useMemo(() => {
    if (selectedBrand === 'all') return photos;

    const selected = brandMap[selectedBrand];
    if (!selected) return photos;

    const childIds = brands
      .filter(b => b.parent_id === selectedBrand)
      .map(b => b.id);

    const matchIds = new Set([selectedBrand, ...childIds]);
    return photos.filter(p => matchIds.has(p.brand_id));
  }, [photos, selectedBrand, brands, brandMap]);

  // Group photos for clustered display — SORTED BY TOP BRANDS FIRST (total item count descending)
  const groupedPhotos = useMemo(() => {
    const groups = {};
    
    filteredPhotos.forEach(photo => {
      const brand = brandMap[photo.brand_id];
      if (!brand) return;

      let groupBrandId = brand.id;
      let groupName = brand.name;
      
      if (selectedBrand === 'all') {
        const parentId = brand.parent_id || brand.id;
        const parentBrand = brandMap[parentId];
        groupBrandId = parentId;
        groupName = parentBrand ? parentBrand.name : 'Unknown';
      }

      if (!groups[groupBrandId]) {
        groups[groupBrandId] = { name: groupName, photos: [], totalCount: 0 };
      }
      groups[groupBrandId].photos.push(photo);
      groups[groupBrandId].totalCount += (photo.count || 1);
    });
    
    // Sort by total item count descending — TOP BRANDS ON TOP
    return Object.entries(groups).sort((a, b) => b[1].totalCount - a[1].totalCount);
  }, [filteredPhotos, selectedBrand, brandMap]);

  // Cap displayed brand clusters to TOP 10 when 'all' is selected
  const displayGroups = useMemo(() => {
    if (selectedBrand === 'all') {
      return groupedPhotos.slice(0, 10);
    }
    return groupedPhotos;
  }, [groupedPhotos, selectedBrand]);

  return (
    <div className="dashboard-section dashboard-section-alt">
      <p className="section-label">Evidence Collection</p>
      <h2 className="section-title">Brand Photo Gallery</h2>
      <p className="section-subtitle">
        Photographic evidence collected during trash audits, arranged in organic brand clusters.
      </p>

      <div className="gallery-header-controls">
        <div className="gallery-search">
          <Search size={16} className="gallery-search-icon" />
          <input
            type="text"
            placeholder="Search brands..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="gallery-search-input"
          />
        </div>

        <div className="gallery-filters-scroll">
          <button
            className={`gallery-filter-btn ${selectedBrand === 'all' ? 'active' : ''}`}
            onClick={() => setSelectedBrand('all')}
          >
            Top 10
          </button>
          {filteredChips.map(brand => (
            <button
              key={brand.id}
              className={`gallery-filter-btn ${selectedBrand === brand.id ? 'active' : ''}`}
              onClick={() => setSelectedBrand(brand.id)}
            >
              {brand.name}
            </button>
          ))}
          {filteredChips.length === 0 && searchQuery && (
            <span className="gallery-no-results">No matches found</span>
          )}
        </div>
      </div>

      {displayGroups.length > 0 ? (
        <div className={`gallery-cluster-container ${selectedBrand !== 'all' ? 'single-brand-view' : ''}`}>
          {displayGroups.map(([groupId, groupData], clusterIndex) => {
            const MAX_PHOTOS_PER_CLUSTER = 10;
            const displayPhotos = groupData.photos.slice(0, MAX_PHOTOS_PER_CLUSTER);
            const totalPhotos = displayPhotos.length;
            const rand = getSeedRandom(groupId);
            const isSingleView = selectedBrand !== 'all';

            // Scattered canvas positioning for non-grid random placement
            const pos = displayGroups.length > 1 
              ? (SCATTER_POSITIONS_10[clusterIndex % 10] || { x: '50%', y: '50%' }) 
              : { x: '50%', y: '50%' };

            // Pseudo-random offset for the Iris brand text bubble
            const brandX = Math.round((rand(1) - 0.5) * 36);
            const brandY = Math.round((rand(2) - 0.5) * 36);

            const baseRadius = isSingleView ? 110 : (totalPhotos >= 5 ? 95 : totalPhotos >= 2 ? 75 : 55);

            // Cluster size tier based on prominence
            const clusterSizeTier = 
              isSingleView || groupData.totalCount >= 50 || totalPhotos >= 4
                ? 'cluster-lg'
                : groupData.totalCount >= 10 || totalPhotos >= 2
                ? 'cluster-md'
                : 'cluster-sm';

            return (
              <div 
                key={groupId} 
                className={`gallery-cluster-group ${clusterSizeTier}`}
                style={{
                  '--scatter-x': pos.x,
                  '--scatter-y': pos.y
                }}
              >
                {/* Iris Brand Text Bubble at Organic Center Offset */}
                <div 
                  className="cluster-brand-badge"
                  style={{
                    left: `calc(50% + ${brandX}px)`,
                    top: `calc(50% + ${brandY}px)`
                  }}
                  onClick={() => setSelectedBrand(groupId)}
                  title={`Filter by ${groupData.name}`}
                >
                  <span className="brand-badge-name">{groupData.name}</span>
                  <span className="brand-badge-count">{groupData.totalCount}</span>
                </div>

                {/* Photo Bubbles in Organic Natural Placement (Max 20 per cluster) */}
                <div className="gallery-cluster-photos">
                  {displayPhotos.map((photo, index) => {
                    const brand = brandMap[photo.brand_id];

                    const pRand1 = rand(index * 10 + 3);
                    const pRand2 = rand(index * 10 + 4);
                    const pRand3 = rand(index * 10 + 5);
                    
                    // Prominence-based size bounds (larger when single brand is selected or for top brands)
                    const minSize = isSingleView ? 115 : (clusterSizeTier === 'cluster-lg' ? 95 : clusterSizeTier === 'cluster-md' ? 75 : 65);
                    const maxSize = isSingleView ? 175 : (clusterSizeTier === 'cluster-lg' ? 195 : clusterSizeTier === 'cluster-md' ? 115 : 95);
                    const bubbleSize = Math.round(minSize + pRand1 * (maxSize - minSize));

                    // Base angle with organic random jitter (+/- 25 deg)
                    const baseAngle = (index / totalPhotos) * 2 * Math.PI - Math.PI / 2;
                    const jitter = (pRand1 - 0.5) * 0.95;
                    const angle = baseAngle + jitter;

                    // Distance with organic random jitter
                    const rFactor = 0.75 + pRand2 * 0.55;
                    const r = baseRadius * rFactor;

                    const x = Math.round(Math.cos(angle) * r);
                    const y = Math.round(Math.sin(angle) * r);

                    const hoverFactor = 1.45 + pRand3 * 0.35;
                    const xHover = Math.round(Math.cos(angle) * r * hoverFactor);
                    const yHover = Math.round(Math.sin(angle) * r * hoverFactor);

                    const floatDuration = (4.5 + pRand2 * 3).toFixed(1);
                    const floatDelay = (pRand3 * 2).toFixed(1);

                    return (
                      <div
                        key={photo.id}
                        className="gallery-bubble-orbit"
                        style={{
                          width: `${bubbleSize}px`,
                          height: `${bubbleSize}px`,
                          left: `calc(50% + ${x}px)`,
                          top: `calc(50% + ${y}px)`,
                          '--x-hover': `${xHover}px`,
                          '--y-hover': `${yHover}px`,
                        }}
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          setLightboxPhoto(photo); 
                        }}
                      >
                        <div 
                          className="gallery-bubble-inner"
                          style={{
                            animationDuration: `${floatDuration}s`,
                            animationDelay: `${floatDelay}s`
                          }}
                        >
                          <Image
                            src={photo.proof_photo_url}
                            alt={brand ? `${brand.name} waste evidence` : 'Waste evidence'}
                            fill
                            sizes="(max-width: 768px) 120px, 200px"
                            style={{ objectFit: 'cover' }}
                            quality={75}
                            loading="lazy"
                          />
                          <div className="gallery-bubble-overlay">
                            <span className="bubble-brand">{brand?.name || 'Unknown'}</span>
                            {photo.count > 0 && <span className="bubble-count">×{photo.count}</span>}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="gallery-empty">
          {selectedBrand === 'all'
            ? 'No photos have been collected yet.'
            : 'No photos for this brand yet.'}
        </div>
      )}

      {/* Lightbox - Loads full resolution image when opened */}
      {lightboxPhoto && (
        <div className="lightbox-overlay" onClick={() => setLightboxPhoto(null)}>
          <button
            className="lightbox-close"
            onClick={(e) => { e.stopPropagation(); setLightboxPhoto(null); }}
          >
            <X size={18} />
          </button>
          <div className="lightbox-content" onClick={e => e.stopPropagation()}>
            <img
              src={lightboxPhoto.proof_photo_url}
              alt={brandMap[lightboxPhoto.brand_id]?.name || 'Evidence photo'}
            />
            <div className="lightbox-caption">
              {brandMap[lightboxPhoto.brand_id]?.name || 'Unknown Brand'}
              {lightboxPhoto.count > 0 && ` — ${lightboxPhoto.count} item${lightboxPhoto.count !== 1 ? 's' : ''}`}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
