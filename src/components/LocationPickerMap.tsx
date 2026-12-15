import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface LocationPickerMapProps {
  latitude: number | null;
  longitude: number | null;
  address?: string;
  onChange: (lat: number, lng: number) => void;
}

const pinIcon = L.divIcon({
  className: 'custom-hazard-pin',
  html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#fbc002;border:3px solid #171c25;transform:rotate(-45deg);box-shadow:0 3px 8px rgba(0,0,0,0.35);"></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 28],
  popupAnchor: [0, -28],
});

export function LocationPickerMap({
  latitude,
  longitude,
  address,
  onChange,
}: LocationPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialLat = latitude ?? 26.8206;
    const initialLng = longitude ?? 30.8025;

    const map = L.map(containerRef.current).setView([initialLat, initialLng], latitude !== null ? 16 : 6);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
      detectRetina: true,
    }).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      onChangeRef.current(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (latitude === null || longitude === null || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return;
    }

    if (!markerRef.current) {
      const marker = L.marker([latitude, longitude], {
        icon: pinIcon,
        draggable: true,
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onChangeRef.current(pos.lat, pos.lng);
      });

      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng([latitude, longitude]);
    }

    if (address) {
      markerRef.current.bindPopup(address).openPopup();
    }

    map.setView([latitude, longitude], Math.max(map.getZoom(), 15), { animate: true });
  }, [latitude, longitude, address]);

  return (
    <div
      ref={containerRef}
      className="w-full h-[220px] rounded-[8px] border border-[#e7eaf0] overflow-hidden z-0"
    />
  );
}
