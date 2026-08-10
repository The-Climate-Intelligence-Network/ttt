'use client';

import { useState, useEffect, useRef } from 'react';
import { MapPin, CheckCircle, Search, X, Loader2 } from 'lucide-react';

export default function GooglePlacesInput({
  value = '',
  onChange,
  onPlaceSelect,
  placeholder = 'Search location on Google Places...',
  style = {},
  coordinatesBadge = null,
}) {
  const [query, setQuery] = useState(value);
  const [predictions, setPredictions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedPlaceInfo, setSelectedPlaceInfo] = useState(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef(null);

  // Sync internal query with prop value when prop changes from outside
  useEffect(() => {
    setQuery(value || '');
  }, [value]);

  // Click outside listener to close dropdown
  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced search predictions fetching
  useEffect(() => {
    if (!query.trim() || query.length < 2) {
      setPredictions([]);
      setIsOpen(false);
      return;
    }

    // Do not search if query matches currently selected place name
    if (selectedPlaceInfo && query === selectedPlaceInfo.name) {
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/places?input=${encodeURIComponent(query.trim())}`);
        const data = await res.json();

        if (data.predictions && data.predictions.length > 0) {
          setPredictions(data.predictions);
          setIsOpen(true);
          setActiveIndex(-1);
        } else {
          setPredictions([]);
          setIsOpen(false);
        }
      } catch (err) {
        console.error('Error fetching places predictions:', err);
        setPredictions([]);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query, selectedPlaceInfo]);

  // Handle selecting a prediction
  const handleSelectPrediction = async (prediction) => {
    setIsOpen(false);
    setLoading(true);
    const displayName = prediction.main_text || prediction.description;
    setQuery(displayName);

    if (onChange) {
      onChange(displayName);
    }

    try {
      const res = await fetch(`/api/places?place_id=${prediction.place_id}`);
      const data = await res.json();

      if (data.lat && data.lng) {
        const placeInfo = {
          name: displayName,
          lat: data.lat,
          lng: data.lng,
          pointString: data.pointString || `POINT(${data.lng} ${data.lat})`,
          placeId: prediction.place_id,
        };

        setSelectedPlaceInfo(placeInfo);

        if (onPlaceSelect) {
          onPlaceSelect({
            name: displayName,
            lat: data.lat,
            lng: data.lng,
            pointString: placeInfo.pointString,
            placeId: prediction.place_id,
            formattedAddress: data.formatted_address || prediction.description,
          });
        }
      }
    } catch (err) {
      console.error('Error fetching place details:', err);
    } finally {
      setLoading(false);
    }
  };

  // Handle free-text geocoding search fallback on Enter
  const handleGeocodeFallback = async () => {
    if (!query.trim()) return;
    setIsOpen(false);
    setLoading(true);

    try {
      const res = await fetch(`/api/places?query=${encodeURIComponent(query.trim())}`);
      const data = await res.json();

      if (data.lat && data.lng) {
        const displayName = query.trim();
        const placeInfo = {
          name: displayName,
          lat: data.lat,
          lng: data.lng,
          pointString: data.pointString || `POINT(${data.lng} ${data.lat})`,
          placeId: data.place_id || null,
        };

        setSelectedPlaceInfo(placeInfo);

        if (onPlaceSelect) {
          onPlaceSelect({
            name: displayName,
            lat: data.lat,
            lng: data.lng,
            pointString: placeInfo.pointString,
            placeId: data.place_id || null,
            formattedAddress: data.formatted_address || displayName,
          });
        }
      }
    } catch (err) {
      console.error('Error geocoding query:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (!isOpen || predictions.length === 0) {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleGeocodeFallback();
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev < predictions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : predictions.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && activeIndex < predictions.length) {
        handleSelectPrediction(predictions[activeIndex]);
      } else {
        handleGeocodeFallback();
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%' }}>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <input
          type="text"
          value={query}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            if (onChange) onChange(val);
            if (selectedPlaceInfo && val !== selectedPlaceInfo.name) {
              setSelectedPlaceInfo(null);
            }
          }}
          onFocus={() => {
            if (predictions.length > 0) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          style={{
            width: '100%',
            padding: '8px 36px 8px 32px',
            borderRadius: '6px',
            border: '1px solid var(--color-surface, #ccc)',
            fontSize: '0.9rem',
            fontFamily: 'inherit',
            outline: 'none',
            transition: 'border-color 0.2s ease',
            ...style,
          }}
        />
        <Search
          size={16}
          style={{
            position: 'absolute',
            left: '10px',
            color: '#777',
            pointerEvents: 'none',
          }}
        />

        {loading ? (
          <Loader2
            size={16}
            style={{
              position: 'absolute',
              right: '10px',
              color: 'var(--color-forest, #2f4e3c)',
              animation: 'spin 1s linear infinite',
            }}
          />
        ) : query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setPredictions([]);
              setIsOpen(false);
              setSelectedPlaceInfo(null);
              if (onChange) onChange('');
              if (onPlaceSelect) {
                onPlaceSelect({ name: '', lat: null, lng: null, pointString: null, placeId: null });
              }
            }}
            style={{
              position: 'absolute',
              right: '8px',
              background: 'transparent',
              border: 'none',
              color: '#888',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              padding: '2px',
            }}
          >
            <X size={14} />
          </button>
        ) : null}
      </div>

      {/* Autocomplete Predictions Dropdown */}
      {isOpen && predictions.length > 0 && (
        <ul
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            zIndex: 1000,
            margin: '4px 0 0 0',
            padding: '4px 0',
            background: 'white',
            border: '1px solid rgba(146, 195, 164, 0.4)',
            borderRadius: '8px',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.12)',
            listStyle: 'none',
            maxHeight: '240px',
            overflowY: 'auto',
          }}
        >
          {predictions.map((p, idx) => (
            <li
              key={p.place_id || idx}
              onClick={() => handleSelectPrediction(p)}
              onMouseEnter={() => setActiveIndex(idx)}
              style={{
                padding: '8px 12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                background: idx === activeIndex ? 'rgba(146, 195, 164, 0.15)' : 'transparent',
                transition: 'background 0.15s ease',
              }}
            >
              <MapPin size={16} style={{ color: 'var(--color-forest, #2f4e3c)', marginTop: '2px', flexShrink: 0 }} />
              <div>
                <div style={{ fontWeight: '600', fontSize: '0.88rem', color: '#111' }}>
                  {p.main_text}
                </div>
                {p.secondary_text && (
                  <div style={{ fontSize: '0.75rem', color: '#666', marginTop: '1px' }}>
                    {p.secondary_text}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Selected Coordinates / PostGIS Status Badge */}
      {(selectedPlaceInfo || coordinatesBadge) && (
        <div
          style={{
            marginTop: '6px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 10px',
            background: 'rgba(63, 102, 79, 0.1)',
            border: '1px solid rgba(63, 102, 79, 0.25)',
            borderRadius: '20px',
            fontSize: '0.75rem',
            color: 'var(--color-forest, #2f4e3c)',
            fontWeight: '600',
          }}
        >
          <MapPin size={12} style={{ color: 'var(--color-jade, #4a7c59)' }} />
          <span>
            {selectedPlaceInfo
              ? `PostGIS: ${selectedPlaceInfo.pointString}`
              : coordinatesBadge}
          </span>
          <CheckCircle size={12} style={{ color: '#2e7d32' }} />
        </div>
      )}
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
