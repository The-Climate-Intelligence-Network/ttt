import { NextResponse } from 'next/server';

const GOOGLE_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAP_API_KEY;

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const placeName = searchParams.get('place');

  if (!placeName) {
    return NextResponse.json(
      { error: 'Missing "place" query parameter.' },
      { status: 400 }
    );
  }

  if (!GOOGLE_API_KEY) {
    return NextResponse.json(
      { error: 'Google Maps API key not configured.' },
      { status: 500 }
    );
  }

  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(placeName)}&key=${GOOGLE_API_KEY}`;
    const response = await fetch(url);
    const data = await response.json();

    if (data.status !== 'OK' || !data.results || data.results.length === 0) {
      return NextResponse.json(
        { error: `Geocoding failed: ${data.status}`, details: data.error_message || null },
        { status: 404 }
      );
    }

    const result = data.results[0];
    return NextResponse.json({
      latitude: result.geometry.location.lat,
      longitude: result.geometry.location.lng,
      place_id: result.place_id,
      formatted_address: result.formatted_address,
    });
  } catch (err) {
    console.error('Geocoding error:', err);
    return NextResponse.json(
      { error: 'Internal server error during geocoding.' },
      { status: 500 }
    );
  }
}
