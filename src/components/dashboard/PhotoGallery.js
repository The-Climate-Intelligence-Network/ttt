'use client';

import { useState, useMemo, useEffect } from 'react';
import Image from 'next/image';
import { X, Search, Layers } from 'lucide-react';

export default function PhotoGallery({ photos, brands, stats = [] }) {
  const [selectedBrand, setSelectedBrand] = useState('all');
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Build brand lookup map
  const brandMap = useMemo(() => {
    const map = {};
    if (brands) {
      brands.forEach(b => { map[b.id] = b; });
    }
    return map;
  }, [brands]);

  // Lookup audit score per parent brand directly from pre-calculated stats (or fallback)
  const brandAuditScores = useMemo(() => {
    const scores = {};
    if (stats && stats.length > 0) {
      stats.forEach(s => {
        if (s.id) scores[s.id] = s.count;
      });
    } else {
      photos.forEach(p => {
        if (!p.brand_id) return;
        const brand = brandMap[p.brand_id];
        if (!brand) return;
        const parentId = brand.parent_id || brand.id;
        scores[parentId] = (scores[parentId] || 0) + (p.count || 1);
      });
    }
    return scores;
  }, [stats, photos, brandMap]);

  // Get list of parent brands pre-sorted directly by leaderboard rank
  const brandsWithPhotos = useMemo(() => {
    const brandIdsWithPhotos = new Set(photos.map(p => p.brand_id).filter(Boolean));

    if (stats && stats.length > 0) {
      const statsBrandList = [];
      const statsSeen = new Set();

      stats.forEach(s => {
        const brandObj = brandMap[s.id] || brands.find(b => b.id === s.id || b.name === s.name);
        if (brandObj && !brandObj.parent_id && !statsSeen.has(brandObj.id)) {
          statsSeen.add(brandObj.id);
          statsBrandList.push(brandObj);
        }
      });

      // Append any remaining parent brands with photos not in stats
      brands.forEach(b => {
        if (!b.parent_id && !statsSeen.has(b.id)) {
          if (brandIdsWithPhotos.has(b.id)) {
            statsBrandList.push(b);
          }
        }
      });

      return statsBrandList;
    }

    return brands.filter(b => {
      if (b.parent_id) return false;
      if (brandIdsWithPhotos.has(b.id)) return true;
      const childrenIds = brands.filter(child => child.parent_id === b.id).map(child => child.id);
      return childrenIds.some(id => brandIdsWithPhotos.has(id));
    }).sort((a, b) => {
      const scoreA = brandAuditScores[a.id] || 0;
      const scoreB = brandAuditScores[b.id] || 0;
      return scoreB - scoreA || a.name.localeCompare(b.name);
    });
  }, [stats, photos, brands, brandMap, brandAuditScores]);

  // Map parent brand ID to rank order (0 = top brand with highest photo count)
  const parentBrandRankMap = useMemo(() => {
    const map = {};
    brandsWithPhotos.forEach((b, index) => {
      map[b.id] = index;
    });
    return map;
  }, [brandsWithPhotos]);

  // Filter brand chips based on search query
  const filteredChips = useMemo(() => {
    if (!searchQuery.trim()) return brandsWithPhotos;
    const lowerQuery = searchQuery.toLowerCase();
    return brandsWithPhotos.filter(b => b.name.toLowerCase().includes(lowerQuery));
  }, [brandsWithPhotos, searchQuery]);

  // Filter & sort photos by top brand rank descending (max 5 photos per brand on mobile, 10 on desktop in Top 10 gallery)
  const filteredPhotos = useMemo(() => {
    let result = [];

    if (selectedBrand === 'all') {
      const top10Parents = brandsWithPhotos.slice(0, 10).map(b => b.id);
      const top10ParentSet = new Set(top10Parents);

      const brandPhotoCountsInTop10 = {};
      const maxPhotosPerBrand = isMobile ? 5 : 10;

      for (const p of photos) {
        if (!p.brand_id) continue;
        const brand = brandMap[p.brand_id];
        const parentId = brand ? (brand.parent_id || brand.id) : p.brand_id;

        if (top10ParentSet.has(parentId)) {
          const currentCount = brandPhotoCountsInTop10[parentId] || 0;
          if (currentCount < maxPhotosPerBrand) {
            brandPhotoCountsInTop10[parentId] = currentCount + 1;
            result.push(p);
          }
        }
      }
    } else {
      const selected = brandMap[selectedBrand];
      if (!selected) {
        result = [...photos];
      } else {
        const childIds = brands
          .filter(b => b.parent_id === selectedBrand)
          .map(b => b.id);

        const matchIds = new Set([selectedBrand, ...childIds]);
        result = photos.filter(p => matchIds.has(p.brand_id));
      }
    }

    // Sort photos by top parent brand rank (rank 0 = top brand first)
    return result.sort((a, b) => {
      const brandA = brandMap[a.brand_id];
      const parentIdA = brandA ? (brandA.parent_id || brandA.id) : a.brand_id;
      const rankA = parentBrandRankMap[parentIdA] ?? 9999;

      const brandB = brandMap[b.brand_id];
      const parentIdB = brandB ? (brandB.parent_id || brandB.id) : b.brand_id;
      const rankB = parentBrandRankMap[parentIdB] ?? 9999;

      if (rankA !== rankB) {
        return rankA - rankB;
      }

      return (b.count || 0) - (a.count || 0);
    });
  }, [photos, selectedBrand, brands, brandMap, brandsWithPhotos, parentBrandRankMap, isMobile]);

  // Generate random-looking yet stable tile spans for photos based on photo ID/URL hash
  const tileSpanMap = useMemo(() => {
    const map = {};

    const getHash = (str) => {
      let hash = 0;
      for (let i = 0; i < str.length; i++) {
        hash = (hash << 5) - hash + str.charCodeAt(i);
        hash |= 0;
      }
      return Math.abs(hash);
    };

    photos.forEach((photo, idx) => {
      const key = photo.id || photo.proof_photo_url || `photo-${idx}`;
      const hash = getHash(key);
      const rand = hash % 100;

      let spanClass = 'collage-tile-standard';
      if (rand < 15) {
        spanClass = 'collage-tile-hero';     // ~15% 2x2
      } else if (rand < 40) {
        spanClass = 'collage-tile-tall';     // ~25% 1x2
      } else {
        spanClass = 'collage-tile-standard'; // ~60% 1x1
      }

      map[key] = spanClass;
    });

    return map;
  }, [photos]);

  return (
    <div className="dashboard-section dashboard-section-alt">
      <div className="gallery-section-header">
        <div>
          <p className="section-label">Evidence Collection</p>
          <h2 className="section-title">Brand Photo Gallery</h2>
          <p className="section-subtitle">
            Photographic evidence collected during trash audits, organized in an interactive collage gallery.
          </p>
        </div>
        <div className="gallery-stats-badge">
          <Layers size={16} />
          <span>{filteredPhotos.length} Photos Displayed</span>
        </div>
      </div>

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
          {filteredChips.map(brand => {
            const score = brandAuditScores[brand.id] || 0;
            return (
              <button
                key={brand.id}
                className={`gallery-filter-btn ${selectedBrand === brand.id ? 'active' : ''}`}
                onClick={() => setSelectedBrand(brand.id)}
              >
                {brand.name}
                {score > 0 && <span className="filter-btn-count">{score}</span>}
              </button>
            );
          })}
          {filteredChips.length === 0 && searchQuery && (
            <span className="gallery-no-results">No brand matches found</span>
          )}
        </div>
      </div>

      {filteredPhotos.length > 0 ? (
        <div className="gallery-collage-grid">
          {filteredPhotos.map((photo, index) => {
            const brand = brandMap[photo.brand_id];
            const key = photo.id || photo.proof_photo_url || `photo-${index}`;
            const spanClass = tileSpanMap[key] || 'collage-tile-standard';

            return (
              <div
                key={photo.id || index}
                className={`collage-tile ${spanClass}`}
                onClick={() => setLightboxPhoto(photo)}
              >
                <Image
                  src={photo.proof_photo_url}
                  alt={brand ? `${brand.name} waste evidence` : 'Waste evidence'}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  style={{ objectFit: 'cover' }}
                  unoptimized
                  loading={index < 8 ? 'eager' : 'lazy'}
                  className="collage-image"
                />

                <div className="collage-tile-overlay">
                  <div className="collage-tile-top">
                    {brand && (
                      <span className="collage-brand-badge">{brand.name}</span>
                    )}
                    {photo.count > 0 && (
                      <span className="collage-count-badge">×{photo.count}</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="gallery-empty">
          {selectedBrand === 'all'
            ? 'No photos have been collected yet.'
            : 'No photos found for the selected brand filter.'}
        </div>
      )}

      {/* Lightbox - Full resolution view */}
      {lightboxPhoto && (
        <div className="lightbox-overlay" onClick={() => setLightboxPhoto(null)}>
          <button
            className="lightbox-close"
            onClick={(e) => { e.stopPropagation(); setLightboxPhoto(null); }}
            aria-label="Close Lightbox"
          >
            <X size={18} />
          </button>
          <div className="lightbox-content" onClick={e => e.stopPropagation()}>
            <img
              src={lightboxPhoto.proof_photo_url}
              alt={brandMap[lightboxPhoto.brand_id]?.name || 'Evidence photo'}
            />
            <div className="lightbox-caption">
              <div className="lightbox-caption-title">
                {brandMap[lightboxPhoto.brand_id]?.name || 'Unknown Brand'}
              </div>
              {lightboxPhoto.count > 0 && (
                <div className="lightbox-caption-sub">
                  {lightboxPhoto.count} item{lightboxPhoto.count !== 1 ? 's' : ''} logged in audit
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
