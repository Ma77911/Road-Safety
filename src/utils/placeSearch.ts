export interface PlaceResult {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  country: string;
  category?: string;
  latitude: number;
  longitude: number;
  score: number;
}

export type PlaceCategory =
  | 'hospital'
  | 'pharmacy'
  | 'school'
  | 'garden'
  | 'market'
  | 'restaurant';

const ASWAN_LAT = 24.0889;
const ASWAN_LNG = 32.8998;

// Egypt bounding box
const EGYPT_BBOX = {
  minLat: 21.7,
  maxLat: 31.7,
  minLng: 24.7,
  maxLng: 37.0,
};

// Full Aswan Governorate bounding box (Edfu in the north to Abu Simbel in the south)
export const ASWAN_GOV_BBOX = {
  minLat: 21.7,
  maxLat: 25.35,
  minLng: 31.3,
  maxLng: 33.6,
};

function isInsideEgypt(lat: number, lng: number): boolean {
  return (
    lat >= EGYPT_BBOX.minLat &&
    lat <= EGYPT_BBOX.maxLat &&
    lng >= EGYPT_BBOX.minLng &&
    lng <= EGYPT_BBOX.maxLng
  );
}

function isInsideAswanGov(lat: number, lng: number): boolean {
  return (
    lat >= ASWAN_GOV_BBOX.minLat &&
    lat <= ASWAN_GOV_BBOX.maxLat &&
    lng >= ASWAN_GOV_BBOX.minLng &&
    lng <= ASWAN_GOV_BBOX.maxLng
  );
}

const AR_EN_TOKENS: [RegExp, string][] = [
  [/حديقة/g, 'garden'],
  [/فيريال|فريال/g, 'ferial'],
  [/استاد|ستاد/g, 'stadium'],
  [/الرياضي|رياضي/g, ''],
  [/الصفا/g, 'safa'],
  [/سوق/g, 'market'],
  [/السياحي/g, 'tourist'],
  [/مستشفى/g, 'hospital'],
  [/الجامعي/g, 'university'],
  [/صيدلية/g, 'pharmacy'],
  [/مدرسة/g, 'school'],
  [/جامعة/g, 'university'],
  [/شارع/g, 'street'],
  [/ميدان/g, 'square'],
  [/كوبري/g, 'bridge'],
  [/محطة/g, 'station'],
  [/مطار/g, 'airport'],
  [/أسوان|اسوان/g, 'aswan'],
  [/دراو/g, 'daraw'],
  [/كوم أمبو|كوم امبو/g, 'kom ombo'],
  [/إدفو|ادفو/g, 'edfu'],
  [/نصر النوبة|نصر النوبه/g, 'nasr el nuba'],
  [/أبو سمبل|ابو سمبل/g, 'abu simbel'],
  [/مصر/g, 'egypt'],
];

function buildSearchQueries(raw: string): string[] {
  const trimmed = raw.trim();
  const queries = new Set<string>([trimmed]);

  const arNorm = trimmed
    .replace(/فيريال/g, 'فريال')
    .replace(/اسوان/g, 'أسوان')
    .replace(/ستاد/g, 'استاد')
    .replace(/ادفو/g, 'إدفو')
    .replace(/ابو سمبل/g, 'أبو سمبل');
  if (arNorm !== trimmed) queries.add(arNorm);

  let enVariant = trimmed;
  for (const [re, en] of AR_EN_TOKENS) {
    enVariant = enVariant.replace(re, en);
  }
  enVariant = enVariant.replace(/\s+/g, ' ').trim();
  if (enVariant !== trimmed && !/[\u0600-\u06FF]/.test(enVariant)) {
    queries.add(enVariant);
  }

  const hasCity =
    /(cairo|alexandria|giza|port said|aswan|daraw|kom ombo|edfu|abu simbel|luxor|القاهرة|الإسكندرية|الجيزة|بورسعيد|أسوان|اسوان|دراو|كوم أمبو|إدفو|ادفو|أبو سمبل|الأقصر|egypt|مصر)/i.test(
      trimmed
    );
  if (!hasCity) {
    queries.add(`${trimmed}, Aswan, Egypt`);
  }

  return Array.from(queries);
}

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function scorePlace(place: Omit<PlaceResult, 'score'>, queries: string[]): number {
  let score = 0;
  const nameLower = place.name.toLowerCase();
  const fullLower = `${place.name} ${place.city} ${place.state} ${place.country}`.toLowerCase();

  for (const q of queries) {
    const ql = q.toLowerCase();
    if (nameLower === ql) score += 90;
    else if (nameLower.includes(ql) || ql.includes(nameLower)) score += 50;
    else {
      const words = ql.split(/\s+/).filter((w) => w.length > 2);
      const matched = words.filter((w) => fullLower.includes(w)).length;
      score += matched * 15;
    }
  }

  if (isInsideAswanGov(place.latitude, place.longitude)) score += 100;
  if (/aswan|أسوان|daraw|دراو|kom ombo|كوم أمبو|edfu|إدفو|abu simbel|أبو سمبل/.test(fullLower)) {
    score += 40;
  }

  const dist = distanceKm(place.latitude, place.longitude, ASWAN_LAT, ASWAN_LNG);
  if (dist < 25) score += 40;
  else if (dist < 150) score += 20;

  return score;
}

export async function searchPlaces(query: string): Promise<PlaceResult[]> {
  const queries = buildSearchQueries(query);
  const rawResults: Omit<PlaceResult, 'score'>[] = [];

  await Promise.all(
    queries.map(async (q) => {
      // 1. Photon API (Egypt bbox + strictly countrycode=EG)
      try {
        const photonUrl = `https://photon.komoot.io/api/?limit=8&lat=${ASWAN_LAT}&lon=${ASWAN_LNG}&bbox=${EGYPT_BBOX.minLng},${EGYPT_BBOX.minLat},${EGYPT_BBOX.maxLng},${EGYPT_BBOX.maxLat}&q=${encodeURIComponent(q)}`;
        const res = await fetch(photonUrl);
        if (res.ok) {
          const data = await res.json();
          for (const f of data.features || []) {
            const p = f.properties || {};
            const [lng, lat] = f.geometry?.coordinates || [];
            if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
            if (!isInsideEgypt(lat, lng)) continue;
            const cc = String(p.countrycode || '').toUpperCase();
            if (cc && cc !== 'EG') continue;

            const name = p.name || p.street || q;
            const city = p.city || p.town || p.village || p.county || '';
            const state = p.state || '';
            const country = p.country || 'Egypt';
            rawResults.push({
              id: `ph-${lat.toFixed(5)}-${lng.toFixed(5)}`,
              name,
              address: [name, city, state, country].filter(Boolean).join(', '),
              city,
              state,
              country,
              category: p.osm_value || p.osm_key,
              latitude: lat,
              longitude: lng,
            });
          }
        }
      } catch {
        // Ignore single-provider error
      }

      // 2. OpenStreetMap Nominatim (strictly countrycodes=eg, Aswan Gov viewbox)
      try {
        const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=8&countrycodes=eg&accept-language=ar,en&viewbox=${ASWAN_GOV_BBOX.minLng},${ASWAN_GOV_BBOX.maxLat},${ASWAN_GOV_BBOX.maxLng},${ASWAN_GOV_BBOX.minLat}&q=${encodeURIComponent(q)}`;
        const res = await fetch(nomUrl);
        if (res.ok) {
          const data = await res.json();
          for (const item of Array.isArray(data) ? data : []) {
            const lat = Number(item.lat);
            const lng = Number(item.lon);
            if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
            if (!isInsideEgypt(lat, lng)) continue;
            const addr = item.address || {};
            if (String(addr.country_code || '').toLowerCase() !== 'eg') continue;

            const name = item.name || item.display_name?.split(',')[0] || q;
            const city = addr.city || addr.town || addr.village || addr.county || '';
            const state = addr.state || '';
            const country = addr.country || 'Egypt';
            rawResults.push({
              id: `nom-${lat.toFixed(5)}-${lng.toFixed(5)}`,
              name,
              address: item.display_name || [name, city, state, country].filter(Boolean).join(', '),
              city,
              state,
              country,
              category: item.type || item.class,
              latitude: lat,
              longitude: lng,
            });
          }
        }
      } catch {
        // Ignore single-provider error
      }

      // 3. Overpass API across ALL of Aswan Governorate (Edfu -> Abu Simbel)
      try {
        const cleanTokens = q
          .replace(/,?\s*(Aswan|Egypt|أسوان|مصر)/gi, '')
          .trim()
          .split(/\s+/)
          .filter((w) => w.length > 1)
          .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
        if (cleanTokens.length > 0) {
          const pattern = cleanTokens.join('.*');
          const bbox = `${ASWAN_GOV_BBOX.minLat},${ASWAN_GOV_BBOX.minLng},${ASWAN_GOV_BBOX.maxLat},${ASWAN_GOV_BBOX.maxLng}`;
          const overpassQuery = `[out:json][timeout:12];(node["name"~"${pattern}",i](${bbox});way["name"~"${pattern}",i](${bbox});node["name:ar"~"${pattern}",i](${bbox});node["name:en"~"${pattern}",i](${bbox}););out center 12;`;
          const res = await fetch('https://overpass-api.de/api/interpreter', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `data=${encodeURIComponent(overpassQuery)}`,
          });
          if (res.ok) {
            const data = await res.json();
            for (const el of data.elements || []) {
              const lat = el.lat ?? el.center?.lat;
              const lng = el.lon ?? el.center?.lon;
              if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
              const tags = el.tags || {};
              const name = tags['name:ar'] || tags.name || tags['name:en'];
              if (!name) continue;
              const city = tags['addr:city'] || 'أسوان';
              const street = tags['addr:street'] || '';
              const category = tags.amenity || tags.leisure || tags.shop || tags.highway || tags.tourism;
              rawResults.push({
                id: `ov-${el.id}`,
                name,
                address: [name, street, city, 'محافظة أسوان', 'مصر'].filter(Boolean).join(', '),
                city,
                state: 'محافظة أسوان',
                country: 'مصر',
                category,
                latitude: lat,
                longitude: lng,
              });
            }
          }
        }
      } catch {
        // Ignore single-provider error
      }
    })
  );

  const deduped: PlaceResult[] = [];
  for (const item of rawResults) {
    const scored: PlaceResult = { ...item, score: scorePlace(item, queries) };
    const duplicate = deduped.find(
      (d) => distanceKm(d.latitude, d.longitude, scored.latitude, scored.longitude) < 0.08
    );
    if (!duplicate) {
      deduped.push(scored);
    } else if (scored.score > duplicate.score) {
      Object.assign(duplicate, scored);
    }
  }

  return deduped.sort((a, b) => b.score - a.score).slice(0, 12);
}

const CATEGORY_FILTERS: Record<PlaceCategory, string> = {
  hospital: '["amenity"~"hospital|clinic"]',
  pharmacy: '["amenity"="pharmacy"]',
  school: '["amenity"~"school|university|college"]',
  garden: '["leisure"~"park|garden"]',
  market: '["amenity"="marketplace"]',
  restaurant: '["amenity"~"restaurant|cafe"]',
};

const CATEGORY_NOMINATIM_QUERY: Record<PlaceCategory, string> = {
  hospital: 'مستشفى أسوان',
  pharmacy: 'صيدلية أسوان',
  school: 'مدرسة أسوان',
  garden: 'حديقة أسوان',
  market: 'سوق أسوان',
  restaurant: 'مطعم أسوان',
};

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

export async function searchPlacesByCategory(
  category: PlaceCategory,
  limit = 25
): Promise<PlaceResult[]> {
  const filter = CATEGORY_FILTERS[category];
  const bbox = `${ASWAN_GOV_BBOX.minLat},${ASWAN_GOV_BBOX.minLng},${ASWAN_GOV_BBOX.maxLat},${ASWAN_GOV_BBOX.maxLng}`;
  const overpassQuery = `[out:json][timeout:12];(node${filter}["name"](${bbox});way${filter}["name"](${bbox}););out center ${limit};`;

  const results: PlaceResult[] = [];

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(overpassQuery)}`,
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) continue;
      const data = await res.json();
      for (const el of data.elements || []) {
        const lat = el.lat ?? el.center?.lat;
        const lng = el.lon ?? el.center?.lon;
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        const tags = el.tags || {};
        const name = tags['name:ar'] || tags.name || tags['name:en'];
        if (!name) continue;
        const city = tags['addr:city'] || 'أسوان';
        const street = tags['addr:street'] || '';
        results.push({
          id: `cat-${el.id}`,
          name,
          address: [name, street, city, 'محافظة أسوان', 'مصر'].filter(Boolean).join(', '),
          city,
          state: 'محافظة أسوان',
          country: 'مصر',
          category,
          latitude: lat,
          longitude: lng,
          score: 100,
        });
      }
      if (results.length > 0) return results;
    } catch {
      // Try next Overpass mirror or Nominatim fallback
    }
  }

  // Fallback to bounded Nominatim query inside Aswan Governorate
  try {
    const q = CATEGORY_NOMINATIM_QUERY[category];
    const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=eg&viewbox=${ASWAN_GOV_BBOX.minLng},${ASWAN_GOV_BBOX.minLat},${ASWAN_GOV_BBOX.maxLng},${ASWAN_GOV_BBOX.maxLat}&bounded=1&limit=${Math.min(limit, 40)}&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, {
      headers: { 'Accept-Language': 'ar,en' },
      signal: AbortSignal.timeout(10000),
    });
    if (res.ok) {
      const data = await res.json();
      for (const item of data || []) {
        const lat = Number(item.lat);
        const lng = Number(item.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || !isInsideAswanGov(lat, lng)) continue;
        if (String(item.address?.country_code || '').toLowerCase() !== 'eg') continue;
        const name = item.name || String(item.display_name || '').split(',')[0].trim();
        if (!name) continue;
        const city = item.address?.city || item.address?.town || item.address?.village || 'أسوان';
        results.push({
          id: `cat-nom-${item.place_id}`,
          name,
          address: String(item.display_name || name),
          city,
          state: item.address?.state || 'محافظة أسوان',
          country: item.address?.country || 'مصر',
          category,
          latitude: lat,
          longitude: lng,
          score: 90,
        });
      }
    }
  } catch {
    // Return whatever was collected
  }

  return results;
}
