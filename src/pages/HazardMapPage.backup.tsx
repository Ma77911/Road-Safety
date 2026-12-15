import { useCallback, useEffect, useState } from 'react';
import { MapPin, Layers, Navigation, ExternalLink, Search, Plus } from 'lucide-react';
import { Badge } from '../components/Badge';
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

export function HazardMapPage({ focusLocation }: HazardMapPageProps) {
  const isAr = useLang() === 'ar';
  const [markers, setMarkers] = useState<MapMarker[]>([]);
  const [selected, setSelected] = useState<MapMarker | null>(null);
  const [satellite, setSatellite] = useState(false);

  // Interactive Location Selection / Address Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [pickedLat, setPickedLat] = useState(focusLocation?.lat ?? 24.0889);
  const [pickedLng, setPickedLng] = useState(focusLocation?.lng ?? 32.8998);
  const [pickedAddress, setPickedAddress] = useState('');
  const [newHazardType, setNewHazardType] = useState('pothole');
  const [newSeverity, setNewSeverity] = useState('medium');
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const loadMapData = useCallback(() => {
    Promise.all([api.getAdminHazards(), api.getReports('all')])
      .then(([hazRes, repRes]) => {
        const hazards: MapMarker[] = (hazRes?.hazards || [])
          .filter((h: any) => Number.isFinite(h.latitude) && Number.isFinite(h.longitude))
          .map((h: any) => ({
            id: h._id,
            source: 'hazard' as const,
            label: h.address || h.description || h.hazardType,
            lat: h.latitude,
            lng: h.longitude,
            severity: h.severityLevel || 'medium',
            type: h.hazardType || 'pothole',
            status: h.hazardStatus || 'active',
            address: h.address || '',
          }));

        const reports: MapMarker[] = (repRes?.reports || [])
          .filter((r: any) => Number.isFinite(r.latitude) && Number.isFinite(r.longitude))
          .map((r: any) => ({
            id: r._id,
            source: 'report' as const,
            label: `${r.reportedHazardType} (${r.user?.fullName || 'Report'})`,
            lat: r.latitude,
            lng: r.longitude,
            severity: r.severityLevel || 'low',
            type: r.reportedHazardType || 'pothole',
            status: r.reportStatus || 'pending',
            address: r.description || '',
          }));

        const combined = [...hazards, ...reports];
        setMarkers(combined);
        if (!focusLocation && combined.length > 0) {
          setSelected((prev) => prev || combined[0]);
          setPickedLat((prev) => prev || combined[0].lat);
          setPickedLng((prev) => prev || combined[0].lng);
        }
      })
      .catch(() => {});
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
      setSelected({
        id: 'focused',
        source: 'report',
        label: focusLocation.label || 'Selected Location',
        lat: focusLocation.lat,
        lng: focusLocation.lng,
        severity: 'high',
        type: focusLocation.label || 'Location',
        status: 'focused',
        address: '',
      });
    }
  }, [focusLocation]);

  const activeLat = selected?.lat ?? pickedLat;
  const activeLng = selected?.lng ?? pickedLng;
  const mapTypeParam = satellite ? '&t=k' : '';
  const embedUrl = `https://maps.google.com/maps?q=${activeLat},${activeLng}&z=15${mapTypeParam}&output=embed`;
  const externalUrl = `https://www.google.com/maps?q=${activeLat},${activeLng}`;

  const handleAddressSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}`
      );
      const results = await res.json();
      if (Array.isArray(results) && results.length > 0) {
        const first = results[0];
        const lat = Number(first.lat);
        const lng = Number(first.lon);
        setPickedLat(lat);
        setPickedLng(lng);
        setPickedAddress(first.display_name || searchQuery);
        setSelected({
          id: 'search',
          source: 'hazard',
          label: first.display_name || searchQuery,
          lat,
          lng,
          severity: newSeverity,
          type: newHazardType,
          status: 'active',
          address: first.display_name || searchQuery,
        });
      }
    } catch {
      // Ignore network errors
    }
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
      setSaveMsg(isAr ? 'تم حفظ الموقع في قاعدة البيانات' : 'Hazard saved to database');
      setTimeout(() => setSaveMsg(null), 3000);
    } catch (err) {
      setSaveMsg(err instanceof Error ? err.message : 'Save failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[#171c25] tracking-tight">
            {isAr ? 'خريطة المخاطر' : 'Hazard Map'}
          </h1>
          <p className="text-[13px] text-[#667085] mt-0.5">
            {isAr ? 'عرض جغرافي للمخاطر والبلاغات الفعلية من قاعدة البيانات' : 'Live geospatial view of hazards and reports from MongoDB'}
          </p>
        </div>
        <button
          onClick={() => setSatellite((s) => !s)}
          className="h-[40px] px-4 bg-white border border-[#e7eaf0] hover:bg-[#f7f8fa] rounded-[8px] text-[13px] font-semibold text-[#171c25] inline-flex items-center gap-2 cursor-pointer"
        >
          <Layers className="w-4 h-4 text-[#536174]" />
          {satellite ? (isAr ? 'عرض الخريطة' : 'Map view') : (isAr ? 'عرض القمر الصناعي' : 'Satellite view')}
        </button>
      </div>

      {/* Address Search & Pin Bar */}
      <form onSubmit={handleAddressSearch} className="flex flex-wrap items-center gap-2.5 bg-white border border-[#e7eaf0] rounded-[12px] p-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isAr ? 'ابحث عن عنوان أو مكان لتحديد الموقع...' : 'Search address or place...'}
            className="w-full h-[38px] pl-9 pr-3 bg-[#f7f8fa] border border-[#e7eaf0] rounded-[8px] text-[12px] outline-none"
          />
        </div>
        <button
          type="submit"
          className="h-[38px] px-4 bg-white border border-[#e7eaf0] rounded-[8px] text-[12px] font-semibold cursor-pointer"
        >
          {isAr ? 'بحث' : 'Search'}
        </button>
        <select
          value={newHazardType}
          onChange={(e) => setNewHazardType(e.target.value)}
          className="h-[38px] px-2.5 border border-[#e7eaf0] rounded-[8px] text-[12px]"
        >
          <option value="pothole">pothole</option>
          <option value="speed_bump">speed_bump</option>
          <option value="flooding">flooding</option>
          <option value="accident">accident</option>
        </select>
        <select
          value={newSeverity}
          onChange={(e) => setNewSeverity(e.target.value)}
          className="h-[38px] px-2.5 border border-[#e7eaf0] rounded-[8px] text-[12px]"
        >
          <option value="low">low</option>
          <option value="medium">medium</option>
          <option value="high">high</option>
          <option value="critical">critical</option>
        </select>
        <button
          type="button"
          onClick={handleCreateAtLocation}
          className="h-[38px] px-4 bg-[#fbc002] hover:bg-[#e5af02] rounded-[8px] text-[12px] font-semibold text-[#171c25] inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          {isAr ? 'حفظ خطر هنا' : 'Save Hazard Here'}
        </button>
        {saveMsg && <span className="text-[12px] font-medium text-[#217a4d]">{saveMsg}</span>}
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Google Maps Embed */}
        <div className="lg:col-span-2 bg-[#eef1f6] border border-[#e7eaf0] rounded-[12px] h-[520px] relative overflow-hidden flex flex-col">
          <iframe
            title="Google Map"
            src={embedUrl}
            className="w-full h-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />

          {/* Database Marker Switcher */}
          {markers.length > 0 && (
            <div className="absolute bottom-3 left-3 right-3 flex flex-wrap gap-2 pointer-events-none">
              {markers.slice(0, 8).map((m) => (
                <button
                  key={`${m.source}-${m.id}`}
                  onClick={() => {
                    setSelected(m);
                    setPickedLat(m.lat);
                    setPickedLng(m.lng);
                  }}
                  className={`pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-full shadow-md cursor-pointer ${
                    selected?.id === m.id ? 'ring-2 ring-[#fbc002]' : ''
                  } ${
                    m.severity === 'critical'
                      ? 'bg-[#b13d31] text-white'
                      : m.severity === 'high'
                      ? 'bg-[#fbc002] text-[#171c25]'
                      : 'bg-[#171c25] text-white'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span className="text-[11px] font-semibold">
                    {m.source === 'report' ? 'R:' : 'H:'} {m.type}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Selected Detail Panel */}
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
              <h2 className="text-[18px] font-bold text-[#171c25]">{selected.label}</h2>
              <p className="text-[13px] text-[#667085] mt-1">{selected.type}</p>

              <div className="mt-6 space-y-3 border-t border-[#e7eaf0] pt-4 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-[#667085]">Latitude</span>
                  <span className="font-mono text-[12px] text-[#171c25]">{selected.lat.toFixed(5)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#667085]">Longitude</span>
                  <span className="font-mono text-[12px] text-[#171c25]">{selected.lng.toFixed(5)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#667085]">{isAr ? 'الحالة' : 'Status'}</span>
                  <Badge variant="warning">{selected.status}</Badge>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-[13px] text-[#667085] py-10 text-center">
              {isAr ? 'لا توجد مواقع مسجلة في قاعدة البيانات بعد' : 'No database coordinates recorded yet'}
            </div>
          )}

          <a
            href={externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full h-[40px] bg-[#fbc002] hover:bg-[#e5af02] rounded-[8px] text-[13px] font-semibold text-[#171c25] inline-flex items-center justify-center gap-2 mt-6 cursor-pointer"
          >
            <Navigation className="w-4 h-4" />
            {isAr ? 'فتح في خرائط Google' : 'Open in Google Maps'}
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
