import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface LeafletMapCanvasProps {
  readonly lat: number;
  readonly lng: number;
  readonly onPickCoordinates: (lat: number, lng: number) => void;
}

export default function LeafletMapCanvas({
  lat,
  lng,
  onPickCoordinates,
}: LeafletMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onPickRef = useRef(onPickCoordinates);
  onPickRef.current = onPickCoordinates;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [lat, lng],
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const icon = L.divIcon({
      className: 'draft-memory-pin',
      html: '<div style="width:26px;height:26px;border-radius:9999px;background:#f4a29e;border:2px solid #fff8f2;box-shadow:0 0 0 5px rgba(244,162,158,0.28);display:flex;align-items:center;justify-content:center;color:#2d1214;font-size:13px;font-weight:700;">♥</div>',
      iconSize: [26, 26],
      iconAnchor: [13, 13],
    });

    const marker = L.marker([lat, lng], { icon }).addTo(map);
    markerRef.current = marker;
    mapRef.current = map;

    map.on('click', (e: L.LeafletMouseEvent) => {
      onPickRef.current(e.latlng.lat, e.latlng.lng);
    });

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!markerRef.current || !mapRef.current) return;
    markerRef.current.setLatLng([lat, lng]);
    mapRef.current.panTo([lat, lng], { animate: true });
  }, [lat, lng]);

  return <div ref={containerRef} className="h-[190px] w-full" />;
}
