import type { LeafletMouseEvent } from 'leaflet';
import { useCallback, useEffect, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'react-leaflet-cluster/dist/assets/MarkerCluster.css';
import 'react-leaflet-cluster/dist/assets/MarkerCluster.Default.css';

import {
  Layers,
  Navigation,
  ExternalLink,
  Search,
  Plus,
} from 'lucide-react';

import { Badge } from '../components/Badge';
import { searchPlaces, searchPlacesByCategory, type PlaceCategory, type PlaceResult } from '../utils/placeSearch';
import { api } from '../api/client';
import { useLang } from '../i18n';

interface HazardMapPageProps {
  focusLocation?: { lat: number; lng: number; label?: string } | null;
}

interface MapMarker {
  id: string;
  source: 'hazard' | 'report';
  label: string;
  lat: number;
  lng: number;
  severity: string;
  type: string;
  status: string;
  address: string;
}

const createIcon = (severity: string) => {
  const color =
    severity === 'critical' ? '#b42318' :
    severity === 'high' ? '#fbc002' :
    severity === 'medium' ? '#2563eb' : '#16a34a';

  return L.divIcon({
    className: '',
    html: `<div style="
      width:22px;height:22px;border-radius:50%;
      background:${color};border:3px solid white;
      box-shadow:0 2px 8px #0005;
    "></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
};

function MapClickHandler({
  onPick,
}: {
  onPick: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e: LeafletMouseEvent) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function MapRecenter({ target }: { target: { lat: number; lng: number; zoom: number } | null }) {
  const map = useMap();

  useEffect(() => {
    if (!target) return;
    map.setView([target.lat, target.lng], target.zoom, { animate: true });
  }, [target, map]);

  return null;
}

export function HazardMapPage({ focusLocation }: HazardMapPageProps) {
  const isAr = useLang() === 'ar';

  const [markers, setMarkers] = useState<MapMarker[]>([]);
  const [selected, setSelected] = useState<MapMarker | null>(null);
  const [satellite, setSatellite] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState<string | null>(null);
  const [pickedLat, setPickedLat] = useState(focusLocation?.lat ?? 24.0889);
  const [pickedLng, setPickedLng] = useState(focusLocation?.lng ?? 32.8998);
  const [mapTarget, setMapTarget] = useState<{ lat: number; lng: number; zoom: number } | null>(
    focusLocation ? { lat: focusLocation.lat, lng: focusLocation.lng, zoom: 16 } : null
  );
  const [pickedAddress, setPickedAddress] = useState('');
  const [newHazardType, setNewHazardType] = useState('pothole');
  const [newSeverity, setNewSeverity] = useState('medium');
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<PlaceCategory | null>(null);
  const [categoryPlaces, setCategoryPlaces] = useState<PlaceResult[]>([]);
  const [categoryLimit, setCategoryLimit] = useState(25);
  const [loadingCategory, setLoadingCategory] = useState(false);

  const loadMapData = useCallback(() => {
    Promise.all([api.getAdminHazards(), api.getReports('all')])
      .then(([hazRes, repRes]) => {
        const hazards: MapMarker[] = (hazRes?.hazards || [])
          .filter((h: any) =>
            Number.isFinite(Number(h.latitude)) &&
            Number.isFinite(Number(h.longitude))
          )
          .map((h: any) => ({
            id: String(h._id),
            source: 'hazard' as const,
            label: h.address || h.description || h.hazardType,
            lat: Number(h.latitude),
            lng: Number(h.longitude),
            severity: h.severityLevel || 'medium',
            type: h.hazardType || 'pothole',
            status: h.hazardStatus || 'active',
            address: h.address || '',
          }));

        const reports: MapMarker[] = (repRes?.reports || [])
          .filter((r: any) =>
            Number.isFinite(Number(r.latitude)) &&
            Number.isFinite(Number(r.longitude))
          )
          .map((r: any) => ({
            id: String(r._id),
            source: 'report' as const,
            label: `${r.reportedHazardType || 'Report'} (${r.user?.fullName || 'Report'})`,
            lat: Number(r.latitude),
            lng: Number(r.longitude),
            severity: r.severityLevel || 'low',
            type: r.reportedHazardType || 'pothole',
            status: r.reportStatus || 'pending',
            address: r.description || '',
          }));

        const combined = [...hazards, ...reports];
        setMarkers(combined);

        if (!focusLocation && combined.length > 0) {
          setSelected(prev => prev || combined[0]);
        }
      })
      .catch(err => console.error('Map loading error:', err));
  }, [focusLocation]);

  useEffect(() => {
    loadMapData();
    const timer = setInterval(loadMapData, 15000);
    return () => clearInterval(timer);
  }, [loadMapData]);

  useEffect(() => {
    if (focusLocation) {
      setPickedLat(focusLocation.lat);
      setPickedLng(focusLocation.lng);
      setMapTarget({ lat: focusLocation.lat, lng: focusLocation.lng, zoom: 16 });

      setSelected({
        id: 'focused',
        source: 'report',
        label: focusLocation.label || 'Selected Location',
        lat: focusLocation.lat,
        lng: focusLocation.lng,
        severity: 'high',
        type: 'Location',
        status: 'focused',
        address: '',
      });
    }
  }, [focusLocation]);

  const handlePick = (lat: number, lng: number) => {
    setPickedLat(lat);
    setPickedLng(lng);
    setPickedAddress('');

    setSelected({
      id: 'picked',
      source: 'hazard',
      label: isAr ? 'موقع جديد' : 'New Location',
      lat,
      lng,
      severity: newSeverity,
      type: newHazardType,
      status: 'selected',
      address: '',
    });
  };

  const handleAddressSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchErr(null);
    setSearchResults([]);
    setSearching(true);
    try {
      const results = await searchPlaces(searchQuery);
      if (results.length > 0) {
        setSearchResults(results);
      } else {
        setSearchErr(isAr ? 'لم يتم العثور على موقع مطابق في مصر. جرب اسماً آخر.' : 'No matching location found in Egypt. Try another name.');
      }
    } catch {
      setSearchErr(isAr ? 'فشل البحث عن الموقع' : 'Search failed');
    } finally {
      setSearching(false);
    }
  };

  const handleSelectMapPlace = (place: PlaceResult) => {
    setPickedLat(place.latitude);
    setPickedLng(place.longitude);
    setPickedAddress(place.address);
    setSearchResults([]);
    setMapTarget({ lat: place.latitude, lng: place.longitude, zoom: 16 });
    setSelected({
      id: 'search',
      source: 'hazard',
      label: place.name,
      lat: place.latitude,
      lng: place.longitude,
      severity: newSeverity,
      type: newHazardType,
      status: 'selected',
      address: place.address,
    });
  };

  const handleSelectCategory = async (cat: PlaceCategory, limit = 25) => {
    setActiveCategory(cat);
    setCategoryLimit(limit);
    setLoadingCategory(true);
    setSearchErr(null);
    try {
      const results = await searchPlacesByCategory(cat, limit);
      setCategoryPlaces(results);
      if (results.length === 0) {
        setSearchErr(isAr ? 'لم يتم العثور على أماكن في هذه الفئة داخل أسوان.' : 'No places found in this category in Aswan.');
      }
    } catch {
      setSearchErr(isAr ? 'فشل تحميل أماكن الفئة' : 'Failed to load category places');
    } finally {
      setLoadingCategory(false);
    }
  };

  const handleClearCategory = () => {
    setActiveCategory(null);
    setCategoryPlaces([]);
    setCategoryLimit(25);
  };

  const handleCreateAtLocation = async () => {
    try {
      await api.createAdminHazard({
        hazardType: newHazardType,
        severityLevel: newSeverity,
        description: pickedAddress || 'Created from Map',
        address: pickedAddress || `${pickedLat.toFixed(5)}, ${pickedLng.toFixed(5)}`,
        latitude: pickedLat,
        longitude: pickedLng,
      });

      loadMapData();
      setSaveMsg(isAr ? 'تم حفظ الخطر بنجاح' : 'Hazard saved successfully');
      setTimeout(() => setSaveMsg(null), 3000);
    } catch (err) {
      setSaveMsg(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const activeLat = selected?.lat ?? pickedLat;
  const activeLng = selected?.lng ?? pickedLng;

  const externalUrl = `https://www.openstreetmap.org/?mlat=${activeLat}&mlon=${activeLng}#map=16/${activeLat}/${activeLng}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[#171c25] tracking-tight">
            {isAr ? 'خريطة المخاطر' : 'Hazard Map'}
          </h1>
          <p className="text-[13px] text-[#667085] mt-0.5">
            {isAr
              ? 'عرض جغرافي للمخاطر والبلاغات الفعلية من قاعدة البيانات'
              : 'Live geospatial view of hazards and reports'}
          </p>
        </div>

        <button
          onClick={() => setSatellite(s => !s)}
          className="h-[40px] px-4 bg-white border border-[#e7eaf0] rounded-[8px] text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <Layers className="w-4 h-4" />
          {satellite
            ? (isAr ? 'عرض الخريطة' : 'Street Map')
            : (isAr ? 'عرض القمر الصناعي' : 'Satellite View')}
        </button>
      </div>

      <form
        onSubmit={handleAddressSearch}
        className="flex flex-wrap items-center gap-2.5 bg-white border border-[#e7eaf0] rounded-[12px] p-3"
      >
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder={isAr ? 'ابحث عن عنوان أو مكان...' : 'Search address or place...'}
            className="w-full h-[38px] pl-9 pr-3 bg-[#f7f8fa] border border-[#e7eaf0] rounded-[8px] text-[12px] outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={searching}
          className="h-[38px] px-4 bg-white border rounded-[8px] text-[12px] font-semibold cursor-pointer disabled:opacity-60"
        >
          {searching ? (isAr ? 'جاري البحث...' : 'Searching...') : (isAr ? 'بحث' : 'Search')}
        </button>

        <select
          value={newHazardType}
          onChange={e => setNewHazardType(e.target.value)}
          className="h-[38px] px-2.5 border rounded-[8px] text-[12px]"
        >
          <option value="pothole">pothole</option>
          <option value="speed_bump">speed_bump</option>
          <option value="flooding">flooding</option>
          <option value="accident">accident</option>
        </select>

        <select
          value={newSeverity}
          onChange={e => setNewSeverity(e.target.value)}
          className="h-[38px] px-2.5 border rounded-[8px] text-[12px]"
        >
          <option value="low">low</option>
          <option value="medium">medium</option>
          <option value="high">high</option>
          <option value="critical">critical</option>
        </select>

        <button
          type="button"
          onClick={handleCreateAtLocation}
          className="h-[38px] px-4 bg-[#fbc002] hover:bg-[#e5af02] rounded-[8px] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          {isAr ? 'حفظ خطر هنا' : 'Save Hazard Here'}
        </button>

        {saveMsg && (
          <span className="text-[12px] font-medium text-[#217a4d]">
            {saveMsg}
          </span>
        )}
        {searchErr && (
          <span className="text-[12px] font-medium text-[#b13d31]">
            {searchErr}
          </span>
        )}
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[12px] font-semibold text-[#667085]">
          {isAr ? 'استكشاف أماكن أسوان:' : 'Explore Aswan:'}
        </span>
        {(
          [
            { key: 'hospital', ar: 'مستشفيات', en: 'Hospitals' },
            { key: 'pharmacy', ar: 'صيدليات', en: 'Pharmacies' },
            { key: 'school', ar: 'مدارس', en: 'Schools' },
            { key: 'garden', ar: 'حدائق', en: 'Gardens' },
            { key: 'market', ar: 'أسواق', en: 'Markets' },
            { key: 'restaurant', ar: 'مطاعم', en: 'Restaurants' },
          ] as { key: PlaceCategory; ar: string; en: string }[]
        ).map((cat) => (
          <button
            key={cat.key}
            type="button"
            disabled={loadingCategory}
            onClick={() => handleSelectCategory(cat.key, 25)}
            className={`px-3 py-1.5 rounded-[8px] text-[12px] font-medium border transition-colors cursor-pointer ${
              activeCategory === cat.key
                ? 'bg-[#2563eb] text-white border-[#2563eb]'
                : 'bg-white text-[#171c25] border-[#e7eaf0] hover:bg-[#f8f9fb]'
            }`}
          >
            {isAr ? cat.ar : cat.en}
          </button>
        ))}

        {activeCategory && (
          <>
            <span className="text-[12px] text-[#667085]">
              {loadingCategory
                ? (isAr ? 'جاري التحميل...' : 'Loading...')
                : `${categoryPlaces.length} ${isAr ? 'مكان' : 'places'}`}
            </span>
            {categoryPlaces.length >= categoryLimit && !loadingCategory && (
              <button
                type="button"
                onClick={() => handleSelectCategory(activeCategory, categoryLimit + 25)}
                className="px-3 py-1.5 rounded-[8px] text-[12px] font-medium bg-[#fff9e6] text-[#171c25] border border-[#fbc002] hover:bg-[#fbc002] cursor-pointer"
              >
                {isAr ? 'تحميل المزيد' : 'Load More'}
              </button>
            )}
            <button
              type="button"
              onClick={handleClearCategory}
              className="px-2.5 py-1.5 rounded-[8px] text-[12px] text-[#b13d31] border border-[#e7eaf0] bg-white hover:bg-[#fef2f2] cursor-pointer"
            >
              {isAr ? 'مسح' : 'Clear'}
            </button>
          </>
        )}
      </div>

      {searchResults.length > 0 && (
        <div className="bg-white border border-[#e7eaf0] rounded-[12px] divide-y divide-[#e7eaf0] max-h-52 overflow-y-auto shadow-sm">
          {searchResults.map((place) => (
            <button
              key={place.id}
              type="button"
              onClick={() => handleSelectMapPlace(place)}
              className="w-full text-start px-4 py-2.5 hover:bg-[#fff9e6] transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-[13px] font-semibold text-[#171c25]">{place.name}</div>
                {place.category && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#eef2ff] text-[#2563eb] font-medium">
                    {place.category}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-[#667085]">
                {[place.address, place.city, place.state].filter(Boolean).join(' • ')}
              </div>
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-[#eef1f6] border border-[#e7eaf0] rounded-[12px] h-[520px] relative overflow-hidden">
          <MapContainer
            center={[24.0889, 32.8998] as [number, number]}
            zoom={11}
            scrollWheelZoom={true}
            className="w-full h-full"
          >
            {satellite ? (
              <>
                <TileLayer
                  attribution="Tiles &copy; Esri"
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                  maxZoom={19}
                />
                <TileLayer
                  attribution="Labels &copy; Esri"
                  url="https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
                  maxZoom={19}
                />
              </>
            ) : (
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                maxZoom={19}
                detectRetina={true}
              />
            )}

            <MapRecenter target={mapTarget} />
            <MapClickHandler onPick={handlePick} />

            <MarkerClusterGroup chunkedLoading>
              {markers.map(m => (
                <Marker
                  key={`${m.source}-${m.id}`}
                  position={[m.lat, m.lng] as [number, number]}
                  icon={createIcon(m.severity)}
                  eventHandlers={{
                    click: () => {
                      setSelected(m);
                      setPickedLat(m.lat);
                      setPickedLng(m.lng);
                      setMapTarget({ lat: m.lat, lng: m.lng, zoom: 16 });
                    },
                  }}
                >
                  <Popup>
                    <strong>{m.label}</strong>
                    <br />
                    {m.type} - {m.severity}
                    <br />
                    {m.status}
                  </Popup>
                </Marker>
              ))}
            </MarkerClusterGroup>

            {categoryPlaces.map((place) => (
              <Marker
                key={`cat-${place.id}`}
                position={[place.latitude, place.longitude] as [number, number]}
                icon={L.divIcon({
                  className: '',
                  html: `<div style="width:14px;height:14px;border-radius:9999px;background:#2563eb;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.4)"></div>`,
                  iconSize: [14, 14],
                  iconAnchor: [7, 7],
                })}
                eventHandlers={{
                  click: () => handleSelectMapPlace(place),
                }}
              >
                <Popup>
                  <strong>{place.name}</strong>
                  {place.category ? (
                    <>
                      <br />
                      <span>{place.category}</span>
                    </>
                  ) : null}
                  {place.address ? (
                    <>
                      <br />
                      <span>{place.address}</span>
                    </>
                  ) : null}
                </Popup>
              </Marker>
            ))}

            {selected?.id === 'picked' || selected?.id === 'search' ? (
              <Marker
                position={[pickedLat, pickedLng] as [number, number]}
                icon={createIcon(newSeverity)}
                draggable={true}
                eventHandlers={{
                  dragend: (e) => {
                    const pos = e.target.getLatLng();
                    handlePick(pos.lat, pos.lng);
                  },
                }}
              >
                <Popup>{selected.label || (isAr ? 'الموقع المختار' : 'Selected Location')}</Popup>
              </Marker>
            ) : null}
          </MapContainer>
        </div>

        <div className="bg-white border border-[#e7eaf0] rounded-[12px] p-5 flex flex-col justify-between">
          {selected ? (
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-[12px] font-semibold text-[#667085]">
                  {selected.source.toUpperCase()}
                </span>
                <Badge
                  variant={
                    selected.severity === 'critical' || selected.severity === 'high'
                      ? 'danger'
                      : 'warning'
                  }
                >
                  {selected.severity}
                </Badge>
              </div>

              <h2 className="text-[18px] font-bold text-[#171c25]">
                {selected.label}
              </h2>
              <p className="text-[13px] text-[#667085] mt-1">
                {selected.type}
              </p>

              <div className="mt-6 space-y-3 border-t border-[#e7eaf0] pt-4 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-[#667085]">Latitude</span>
                  <span className="font-mono text-[12px]">
                    {selected.lat.toFixed(5)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#667085]">Longitude</span>
                  <span className="font-mono text-[12px]">
                    {selected.lng.toFixed(5)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#667085]">
                    {isAr ? 'الحالة' : 'Status'}
                  </span>
                  <Badge variant="warning">{selected.status}</Badge>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-[13px] text-[#667085] py-10 text-center">
              {isAr ? 'لا توجد مواقع مسجلة بعد' : 'No locations recorded yet'}
            </div>
          )}

          <a
            href={externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full h-[40px] bg-[#fbc002] hover:bg-[#e5af02] rounded-[8px] text-[13px] font-semibold inline-flex items-center justify-center gap-2 mt-6"
          >
            <Navigation className="w-4 h-4" />
            {isAr ? 'فتح في OpenStreetMap' : 'Open in OpenStreetMap'}
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}



