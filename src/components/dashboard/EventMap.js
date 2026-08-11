'use client';

import { useEffect, useRef } from 'react';
import { MapPin } from 'lucide-react';
import {
  Map as MapLibreMap,
  NavigationControl,
  AttributionControl,
  Popup,
  LngLatBounds,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

// ── Colours (from CIN design system) ──────────────────────────────────────────
const TEAL   = '#46A6A8'; // event point fill
const FOREST = '#3F664F'; // popup accent
const WHITE  = '#FFFFFF';

// ── Ultra-reliable light basemap style ───────────────────────────────────────
const CARTO_POSITRON_STYLE = {
  version: 8,
  glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
  sources: {
    'carto-positron': {
      type: 'raster',
      tiles: [
        'https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
        'https://b.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
        'https://c.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
        'https://d.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
      ],
      tileSize: 256,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
    },
  },
  layers: [
    {
      id: 'carto-positron-layer',
      type: 'raster',
      source: 'carto-positron',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

export default function EventMap({ events }) {
  const containerRef = useRef(null);
  const mapRef       = useRef(null);

  // Build a GeoJSON FeatureCollection from processed events
  const buildGeoJSON = (events) => {
    const features = [];

    (events || []).forEach((event) => {
      let addedFromLocations = false;

      if (event.is_multi_location && event.locations?.length) {
        event.locations.forEach((loc, i) => {
          if (loc.latitude != null && loc.longitude != null) {
            addedFromLocations = true;
            features.push({
              type: 'Feature',
              properties: {
                id:           `${event.id}-loc-${i}`,
                name:         event.name,
                locationName: typeof loc === 'string' ? loc : (loc.name || `Location ${i + 1}`),
                organization: event.organization || '',
                district:     event.district || '',
                event_date:   event.event_date || '',
              },
              geometry: {
                type:        'Point',
                coordinates: [loc.longitude, loc.latitude],
              },
            });
          }
        });
      }

      if (!addedFromLocations && event.latitude != null && event.longitude != null) {
        features.push({
          type: 'Feature',
          properties: {
            id:           event.id,
            name:         event.name,
            locationName: event.location || '',
            organization: event.organization || '',
            district:     event.district || '',
            event_date:   event.event_date || '',
          },
          geometry: {
            type:        'Point',
            coordinates: [event.longitude, event.latitude],
          },
        });
      }
    });

    return { type: 'FeatureCollection', features };
  };

  // Keep a ref to latest events so the map 'load' closure always reads fresh data
  const eventsRef = useRef(events);
  useEffect(() => {
    eventsRef.current = events;
  }, [events]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new MapLibreMap({
      container: containerRef.current,
      style:             CARTO_POSITRON_STYLE,
      center:            [80.7718, 7.8731],
      zoom:              6.2,
      minZoom:           5,
      maxZoom:           16,
      attributionControl: false,
      pitchWithRotate:   false,
      dragRotate:        false,
    });

    mapRef.current = map;

    // ResizeObserver ensures canvas resizes whenever container dimensions change (e.g. mobile responsive reflow)
    const resizeObserver = new ResizeObserver(() => {
      if (mapRef.current) {
        mapRef.current.resize();
      }
    });
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    map.addControl(new AttributionControl({ compact: true }), 'bottom-right');
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');

    map.on('load', () => {
      // Force canvas resize to match container — critical when rendered inside a flex/grid parent
      map.resize();
      const geojson = buildGeoJSON(eventsRef.current);

      map.addSource('events', {
        type:           'geojson',
        data:           geojson,
        cluster:        true,
        clusterMaxZoom: 12,
        clusterRadius:  50,
      });

      // ── Cluster circles ────────────────────────────────────────────────────
      map.addLayer({
        id: 'clusters', type: 'circle', source: 'events',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color':        TEAL,
          'circle-radius':       ['step', ['get', 'point_count'], 20, 5, 26, 10, 34],
          'circle-opacity':      0.92,
          'circle-stroke-width': 2.5,
          'circle-stroke-color': WHITE,
        },
      });

      // ── Cluster count label ────────────────────────────────────────────────
      map.addLayer({
        id: 'cluster-count', type: 'symbol', source: 'events',
        filter: ['has', 'point_count'],
        layout: {
          'text-field':   ['get', 'point_count_abbreviated'],
          'text-font':    ['Open Sans Regular', 'Arial Unicode MS Regular'],
          'text-size': 13, 'text-anchor': 'center',
          'text-justify': 'center', 'text-offset': [0, 0.1],
        },
        paint: { 'text-color': WHITE },
      });

      // ── Single-point circles ───────────────────────────────────────────────
      map.addLayer({
        id: 'unclustered-point', type: 'circle', source: 'events',
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color':        TEAL,
          'circle-radius':       10,
          'circle-opacity':      0.92,
          'circle-stroke-width': 2.5,
          'circle-stroke-color': WHITE,
        },
      });

      // ── Pulse ring ─────────────────────────────────────────────────────────
      map.addLayer({
        id: 'unclustered-pulse', type: 'circle', source: 'events',
        filter: ['!', ['has', 'point_count']],
        paint: { 'circle-color': TEAL, 'circle-radius': 16, 'circle-opacity': 0.18 },
      });

      // ── Click cluster → zoom in ────────────────────────────────────────────
      map.on('click', 'clusters', (e) => {
        const features = map.queryRenderedFeatures(e.point, { layers: ['clusters'] });
        if (!features.length) return;
        const clusterId = features[0].properties?.cluster_id;
        map.getSource('events')
          .getClusterExpansionZoom(clusterId)
          .then((zoom) => map.easeTo({ center: features[0].geometry.coordinates, zoom }));
      });

      // ── Popup on single points ─────────────────────────────────────────────
      const popup = new Popup({
        closeButton: true, closeOnClick: false,
        offset: 18, className: 'ttt-map-popup', maxWidth: '280px',
      });

      map.on('click', 'unclustered-point', (e) => {
        const p      = e.features[0].properties;
        const coords = e.features[0].geometry.coordinates.slice();
        const dateStr = p.event_date
          ? new Date(p.event_date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
          : '';
        popup.setLngLat(coords).setHTML(`
          <div class="ttt-popup-inner">
            <div class="ttt-popup-title">${p.name}</div>
            ${p.locationName ? `<div class="ttt-popup-row">📍 ${p.locationName}</div>` : ''}
            ${p.organization ? `<div class="ttt-popup-row ttt-popup-muted">${p.organization}</div>` : ''}
            ${dateStr        ? `<div class="ttt-popup-row ttt-popup-muted">${dateStr}</div>` : ''}
            ${p.district     ? `<div class="ttt-popup-row ttt-popup-muted">${p.district} District</div>` : ''}
          </div>
        `).addTo(map);
      });

      map.on('mouseenter', 'unclustered-point', () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'unclustered-point', () => { map.getCanvas().style.cursor = ''; });
      map.on('mouseenter', 'clusters', () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'clusters', () => { map.getCanvas().style.cursor = ''; });

      // Fit bounds to markers
      if (geojson.features.length > 0) {
        const bounds = new LngLatBounds();
        geojson.features.forEach((f) => bounds.extend(f.geometry.coordinates));
        if (geojson.features.length === 1) {
          map.easeTo({ center: geojson.features[0].geometry.coordinates, zoom: 10 });
        } else {
          map.fitBounds(bounds, { padding: 60, maxZoom: 12 });
        }
      }
    });

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update GeoJSON source whenever events change after the map is loaded
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const update = () => {
      const source = map.getSource('events');
      if (source) {
        const geojson = buildGeoJSON(events);
        source.setData(geojson);

        // Re-fit bounds when new markers appear
        if (geojson.features.length > 0) {
          const bounds = new LngLatBounds();
          geojson.features.forEach((f) => bounds.extend(f.geometry.coordinates));
          if (geojson.features.length === 1) {
            map.easeTo({ center: geojson.features[0].geometry.coordinates, zoom: 10 });
          } else {
            map.fitBounds(bounds, { padding: 60, maxZoom: 12 });
          }
        }
      }
    };

    if (map.isStyleLoaded()) {
      update();
    } else {
      map.once('load', update);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events]);


  const hasMarkers = (events || []).some(
    (e) =>
      (e.latitude != null && e.longitude != null) ||
      (e.is_multi_location && e.locations?.some((l) => l.latitude != null && l.longitude != null))
  );

  return (
    <div className="dashboard-section">
      <p className="section-label">Geographic Distribution</p>
      <h2 className="section-title">Event Locations</h2>
      <p className="section-subtitle">
        Cleanup events mapped across Sri Lanka. Click a pin to see event details, or click a
        cluster to zoom in.
      </p>

      {/* Popup & control overrides — self-contained, matching CIN palette */}
      <style>{`
        .ttt-map-popup .maplibregl-popup-content {
          background: #fff;
          border: 1px solid rgba(86, 130, 101, 0.18);
          border-radius: 10px;
          padding: 12px 16px;
          box-shadow: 0 4px 20px rgba(63, 102, 79, 0.14);
          font-family: inherit;
          font-size: 13px;
          color: #2F3E34;
        }
        .ttt-map-popup .maplibregl-popup-close-button {
          color: #568265;
          font-size: 16px;
          padding: 4px 8px;
        }
        .ttt-map-popup .maplibregl-popup-tip { display: none; }
        .ttt-popup-inner { display: flex; flex-direction: column; gap: 4px; }
        .ttt-popup-title {
          font-size: 0.95rem;
          font-weight: 700;
          color: ${FOREST};
          margin-bottom: 2px;
        }
        .ttt-popup-row { font-size: 0.82rem; color: #2F3E34; }
        .ttt-popup-muted { opacity: 0.65; }
        .maplibregl-ctrl-group {
          border-radius: 8px !important;
          overflow: hidden;
          box-shadow: 0 2px 8px rgba(0,0,0,0.10) !important;
        }
      `}</style>

      {/* Map container is ALWAYS rendered so MapLibre can attach at mount */}
      <div style={{
        position: 'relative',
        borderRadius: 'var(--border-radius-lg)',
        overflow: 'hidden',
        border: '1px solid rgba(146, 195, 164, 0.25)',
      }}>
        <div ref={containerRef} className="map-container" />
        {!hasMarkers && (
          <div style={{
            position: 'absolute', inset: 0,
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            gap: '12px', pointerEvents: 'none',
            background: 'rgba(255,255,255,0.75)',
            borderRadius: 'var(--border-radius-lg)',
          }}>
            <MapPin size={32} style={{ color: 'var(--color-forest)', opacity: 0.5 }} />
            <span style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--color-forest)', opacity: 0.6 }}>
              No events with location coordinates yet.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
