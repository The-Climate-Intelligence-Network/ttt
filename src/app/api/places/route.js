import { NextResponse } from 'next/server';

const GOOGLE_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAP_API_KEY;

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const input = searchParams.get('input');
  const placeId = searchParams.get('place_id');
  const query = searchParams.get('query');

  if (!GOOGLE_API_KEY) {
    return NextResponse.json(
      { error: 'Google Maps API key not configured.' },
      { status: 500 }
    );
  }

  try {
    // 1. Autocomplete Search Predictions
    if (input) {
      const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(input)}&key=${GOOGLE_API_KEY}`;
      const res = await fetch(url);
      const data = await res.json();

      if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
        return NextResponse.json(
          { error: `Places API error: ${data.status}`, predictions: [] },
          { status: 400 }
        );
      }

      const predictions = (data.predictions || []).map(p => ({
        place_id: p.place_id,
        description: p.description,
        main_text: p.structured_formatting?.main_text || p.description,
        secondary_text: p.structured_formatting?.secondary_text || '',
      }));

      return NextResponse.json({ predictions });
    }

    // 2. Fetch Place Details / Geocode by Place ID
    if (placeId) {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?place_id=${encodeURIComponent(placeId)}&key=${GOOGLE_API_KEY}`;
      const res = await fetch(url);
      const data = await res.json();

      if (data.status !== 'OK' || !data.results || data.results.length === 0) {
        return NextResponse.json(
          { error: `Geocoding place_id failed: ${data.status}` },
          { status: 404 }
        );
      }

      const result = data.results[0];
      const lat = result.geometry.location.lat;
      const lng = result.geometry.location.lng;
      const name = result.formatted_address;

      return NextResponse.json({
        name,
        lat,
        lng,
        pointString: `POINT(${lng} ${lat})`,
        place_id: placeId,
        formatted_address: result.formatted_address,
      });
    }

    // 3. Fallback Geocode by free text address query
    if (query) {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query)}&key=${GOOGLE_API_KEY}`;
      const res = await fetch(url);
      const data = await res.json();

      if (data.status !== 'OK' || !data.results || data.results.length === 0) {
        return NextResponse.json(
          { error: `Geocoding query failed: ${data.status}` },
          { status: 404 }
        );
      }

      const result = data.results[0];
      const lat = result.geometry.location.lat;
      const lng = result.geometry.location.lng;

      return NextResponse.json({
        name: result.formatted_address,
        lat,
        lng,
        pointString: `POINT(${lng} ${lat})`,
        place_id: result.place_id,
        formatted_address: result.formatted_address,
      });
    }

    return NextResponse.json(
      { error: 'Missing "input", "place_id", or "query" parameter.' },
      { status: 400 }
    );
  } catch (err) {
    console.error('Google Places API error:', err);
    return NextResponse.json(
      { error: 'Internal server error.' },
      { status: 500 }
    );
  }
}
