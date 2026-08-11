'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { supabase } from '@/lib/supabase';
import StatsHero from '@/components/dashboard/StatsHero';
import BrandLeaderboard from '@/components/dashboard/BrandLeaderboard';
import PhotoGallery from '@/components/dashboard/PhotoGallery';
import EPRSection from '@/components/dashboard/EPRSection';
import { Loader2, MapPin } from 'lucide-react';

import './dashboard.css';

// MapLibre GL uses WebGL/browser-only APIs — must be loaded client-side only
const EventMap = dynamic(() => import('@/components/dashboard/EventMap'), {
  ssr: false,
  loading: () => (
    <div className="dashboard-section">
      <p className="section-label">Geographic Distribution</p>
      <h2 className="section-title">Event Locations</h2>
      <div className="map-placeholder">
        <div className="map-placeholder-icon"><MapPin size={32} /></div>
        <div className="map-placeholder-text">Loading map…</div>
      </div>
    </div>
  ),
});


export default function PublicDashboard() {
  const [loading, setLoading] = useState(true);
  const [brands, setBrands] = useState([]);
  const [stats, setStats] = useState([]);
  const [separatedStats, setSeparatedStats] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [events, setEvents] = useState([]);
  const [totals, setTotals] = useState({
    items: 0,
    events: 0,
    teams: 0,
    brands: 0,
  });

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      // 1. Fetch all brands
      const { data: allBrands } = await supabase
        .from('brands')
        .select('id, name, is_custom, parent_id')
        .order('name');

      if (allBrands) setBrands(allBrands);

      // 2. Fetch all audit items with brand + team/event info
      const { data: itemsData } = await supabase
        .from('audit_items')
        .select(`
          count,
          brand_id,
          proof_photo_url,
          id,
          brands ( name ),
          audits (
            team_id,
            teams (
              name,
              event_id
            )
          )
        `);

      // 3. Fetch events with coordinates (PostGIS point → extract lat/lng via RPC or raw)
      const { data: eventsData, error: eventsErr } = await supabase
        .from('events')
        .select('id, name, is_active, event_date, district, location, is_multi_location, locations, organization, place_id, coordinates')
        .order('created_at', { ascending: false });

      // 4. Fetch team count
      const { count: teamCount } = await supabase
        .from('teams')
        .select('id', { count: 'exact', head: true });

      // Helper to parse lat/lng from any coordinate representation (GeoJSON, WKT, JSON, or LatLng object)
      const parseCoords = (coords) => {
        if (!coords) return { lat: null, lng: null };

        // GeoJSON object or LatLng object
        if (typeof coords === 'object') {
          if (Array.isArray(coords.coordinates) && coords.coordinates.length >= 2) {
            return { lng: parseFloat(coords.coordinates[0]), lat: parseFloat(coords.coordinates[1]) };
          }
          if (coords.latitude != null && coords.longitude != null) {
            return { lat: parseFloat(coords.latitude), lng: parseFloat(coords.longitude) };
          }
          if (coords.lat != null && coords.lng != null) {
            return { lat: parseFloat(coords.lat), lng: parseFloat(coords.lng) };
          }
        }

        // String representations
        if (typeof coords === 'string') {
          const trimmed = coords.trim();
          // WKT / EWKT: POINT(lng lat) or SRID=4326;POINT(lng lat)
          const wktMatch = trimmed.match(/POINT\s*\(\s*([-\d.]+)\s+([-\d.]+)\s*\)/i);
          if (wktMatch) {
            return { lng: parseFloat(wktMatch[1]), lat: parseFloat(wktMatch[2]) };
          }

          // JSON string
          if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
            try {
              return parseCoords(JSON.parse(trimmed));
            } catch (e) {}
          }
        }

        return { lat: null, lng: null };
      };

      // Process events — parse PostGIS coordinates
      const processedEvents = (eventsData || []).map(event => {
        const { lat, lng } = parseCoords(event.coordinates);

        // Process multi-location locations for coordinates
        let processedLocations = [];
        if (event.is_multi_location && event.locations) {
          let locs = [];
          try {
            locs = typeof event.locations === 'string'
              ? JSON.parse(event.locations)
              : event.locations;
          } catch (e) {
            locs = [];
          }

          if (Array.isArray(locs)) {
            processedLocations = locs.map(loc => {
              if (typeof loc === 'string') {
                return { name: loc, latitude: null, longitude: null };
              }
              const p = parseCoords(loc.coordinates || loc);
              return {
                ...loc,
                latitude: p.lat ?? loc.latitude ?? null,
                longitude: p.lng ?? loc.longitude ?? null,
              };
            });
          }
        }

        return {
          ...event,
          latitude: lat,
          longitude: lng,
          locations: processedLocations,
        };
      });

      setEvents(processedEvents);

      // Process brand statistics
      if (itemsData && allBrands) {
        let totalItemCount = 0;
        const brandCounts = {};
        const separatedBrandCounts = {};
        const uniqueBrandsWithItems = new Set();

        // Collect photos
        const allPhotos = [];

        itemsData.forEach(item => {
          totalItemCount += item.count;

          const brandData = allBrands.find(b => b.id === item.brand_id) || {
            id: item.brand_id,
            name: item.brands?.name || 'Unknown',
            parent_id: null,
          };

          if (item.count > 0) {
            uniqueBrandsWithItems.add(brandData.parent_id || brandData.id);
          }

          // Parent-level aggregation
          const targetBrandId = brandData.parent_id || brandData.id;
          const targetBrandName = allBrands.find(b => b.id === targetBrandId)?.name || brandData.name;

          if (!brandCounts[targetBrandName]) {
            brandCounts[targetBrandName] = { id: targetBrandId, total: 0, subBrands: {} };
          }
          brandCounts[targetBrandName].total += item.count;

          if (brandData.parent_id) {
            brandCounts[targetBrandName].subBrands[brandData.name] =
              (brandCounts[targetBrandName].subBrands[brandData.name] || 0) + item.count;
          }

          // Separated level
          const rawBrandName = brandData.name || 'Unknown';
          separatedBrandCounts[rawBrandName] = (separatedBrandCounts[rawBrandName] || 0) + item.count;

          // Collect proof photos
          if (item.proof_photo_url) {
            allPhotos.push({
              id: item.id,
              brand_id: item.brand_id,
              proof_photo_url: item.proof_photo_url,
              count: item.count,
            });
          }
        });

        const sortedStats = Object.entries(brandCounts)
          .map(([name, data]) => ({ id: data.id, name, count: data.total, subBrands: data.subBrands }))
          .sort((a, b) => b.count - a.count);

        const sortedSeparatedStats = Object.entries(separatedBrandCounts)
          .map(([name, count]) => ({ name, count, subBrands: {} }))
          .sort((a, b) => b.count - a.count);

        setStats(sortedStats);
        setSeparatedStats(sortedSeparatedStats);
        setPhotos(allPhotos);

        setTotals({
          items: totalItemCount,
          events: processedEvents.length,
          teams: teamCount || 0,
          brands: uniqueBrandsWithItems.size,
        });
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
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

      {/* Hero Stats */}
      <StatsHero
        totalItems={totals.items}
        totalEvents={totals.events}
        totalTeams={totals.teams}
        totalBrands={totals.brands}
      />

      {/* Brand Leaderboard */}
      <BrandLeaderboard stats={stats} separatedStats={separatedStats} />

      {/* Photo Gallery */}
      <PhotoGallery photos={photos} brands={brands} stats={stats} />

      {/* Event Map */}
      <EventMap events={events} />

      {/* EPR Section */}
      <EPRSection />
    </div>
  );
}
