'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { MapPin } from 'lucide-react';

const MAP_STYLES = [
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#c9d9cf' }] },
  { featureType: 'landscape', elementType: 'geometry', stylers: [{ color: '#eef2eb' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#d4ddd6' }] },
  { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ color: '#92C3A4' }] },
  { featureType: 'all', elementType: 'labels.text.fill', stylers: [{ color: '#3F664F' }] },
];

function loadGoogleMaps(apiKey) {
  return new Promise((resolve, reject) => {
    if (window.google?.maps) {
      resolve(window.google.maps);
      return;
    }
    const existingScript = document.querySelector('script[src*="maps.googleapis.com"]');
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(window.google.maps));
      existingScript.addEventListener('error', reject);
      return;
    }
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=marker`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.google.maps);
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

export default function EventMap({ events }) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState(false);
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAP_API_KEY;

  // Extract markers from events that have coordinates
  const markers = useCallback(() => {
    const result = [];
    if (!events) return result;

    events.forEach(event => {
      if (event.is_multi_location && event.locations) {
        // Multi-location event: each location may have its own coordinates
        const locs = typeof event.locations === 'string'
          ? JSON.parse(event.locations)
          : event.locations;
        locs.forEach((loc, i) => {
          if (loc.latitude && loc.longitude) {
            result.push({
              id: `${event.id}-loc-${i}`,
              lat: loc.latitude,
              lng: loc.longitude,
              title: `${event.name} — ${loc.name || `Location ${i + 1}`}`,
              event,
              locationName: loc.name || `Location ${i + 1}`,
            });
          }
        });
      } else if (event.latitude && event.longitude) {
        // Single-location event with coordinates
        result.push({
          id: event.id,
          lat: event.latitude,
          lng: event.longitude,
          title: event.name,
          event,
          locationName: event.location || '',
        });
      }
    });
    return result;
  }, [events]);

  useEffect(() => {
    if (!apiKey || !mapRef.current) return;

    const markerData = markers();
    if (markerData.length === 0) return;

    loadGoogleMaps(apiKey)
      .then((maps) => {
        // Calculate bounds
        const bounds = new maps.LatLngBounds();
        markerData.forEach(m => bounds.extend({ lat: m.lat, lng: m.lng }));

        const map = new maps.Map(mapRef.current, {
          center: bounds.getCenter(),
          zoom: 8,
          styles: MAP_STYLES,
          disableDefaultUI: false,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
          zoomControl: true,
        });

        map.fitBounds(bounds, { padding: 60 });
        mapInstanceRef.current = map;

        // Add markers
        const infoWindow = new maps.InfoWindow();

        markerData.forEach(m => {
          const marker = new maps.Marker({
            position: { lat: m.lat, lng: m.lng },
            map,
            title: m.title,
            icon: {
              path: maps.SymbolPath.CIRCLE,
              scale: 10,
              fillColor: '#3F664F',
              fillOpacity: 0.9,
              strokeColor: '#FCCE55',
              strokeWeight: 2,
            },
          });

          const eventDate = m.event.event_date
            ? new Date(m.event.event_date).toLocaleDateString('en-US', {
                year: 'numeric', month: 'short', day: 'numeric'
              })
            : '';

          marker.addListener('click', () => {
            infoWindow.setContent(`
              <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; padding: 4px; max-width: 260px;">
                <div style="font-size: 1rem; font-weight: 700; color: #3F664F; margin-bottom: 4px;">
                  ${m.event.name}
                </div>
                ${m.locationName ? `<div style="font-size: 0.85rem; color: #568265; margin-bottom: 2px;">📍 ${m.locationName}</div>` : ''}
                ${m.event.organization ? `<div style="font-size: 0.8rem; color: #2F3E34; opacity: 0.7;">${m.event.organization}</div>` : ''}
                ${eventDate ? `<div style="font-size: 0.8rem; color: #2F3E34; opacity: 0.7;">${eventDate}</div>` : ''}
                ${m.event.district ? `<div style="font-size: 0.8rem; color: #2F3E34; opacity: 0.7;">${m.event.district} District</div>` : ''}
              </div>
            `);
            infoWindow.open(map, marker);
          });
        });

        setMapLoaded(true);
      })
      .catch((err) => {
        console.error('Failed to load Google Maps:', err);
        setMapError(true);
      });
  }, [apiKey, markers]);

  const markerData = markers();
  const hasMarkers = markerData.length > 0;

  if (!apiKey) {
    return (
      <div className="dashboard-section">
        <p className="section-label">Geographic Distribution</p>
        <h2 className="section-title">Event Locations</h2>
        <div className="map-placeholder">
          <div className="map-placeholder-icon"><MapPin size={32} /></div>
          <div className="map-placeholder-text">Map API key not configured.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-section">
      <p className="section-label">Geographic Distribution</p>
      <h2 className="section-title">Event Locations</h2>
      <p className="section-subtitle">
        Cleanup events mapped across locations. Each pin represents an event
        site where trash audit data was collected.
      </p>

      {hasMarkers ? (
        <div ref={mapRef} className="map-container" />
      ) : (
        <div className="map-placeholder">
          <div className="map-placeholder-icon"><MapPin size={32} /></div>
          <div className="map-placeholder-text">
            No events with location coordinates yet. Coordinates will appear as new events are created with location data.
          </div>
        </div>
      )}

      {mapError && (
        <div className="map-placeholder">
          <div className="map-placeholder-text">Unable to load map. Please try again later.</div>
        </div>
      )}
    </div>
  );
}
