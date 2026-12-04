import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ExternalLink, MapPin, Navigation, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import { formatDisplayDate } from '../../services/dateCalculator';
import { buildGoogleMapsDirectionsUrl } from '../../services/mapService';
import { MemoryItem } from '../../types/app';

export interface MemoryMapTabProps {
  readonly memories: MemoryItem[];
  readonly initialSelectedId?: string | null;
  readonly onOpenLightbox: (image: { src: string; title: string }) => void;
  readonly onRequestEdit: (memory: MemoryItem) => void;
  readonly onRequestAddWithMap: () => void;
}

function createPinIcon(isSelected: boolean): L.DivIcon {
  const size = isSelected ? 34 : 26;
  const bg = isSelected ? '#f6c28b' : '#f4a29e';
  const ring = isSelected ? '0 0 0 5px rgba(246,194,139,0.28)' : '0 4px 12px rgba(0,0,0,0.5)';

  return L.divIcon({
    className: 'custom-memory-pin',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${bg};border:2px solid #fff8f2;box-shadow:${ring};display:flex;align-items:center;justify-content:center;color:#2d1214;font-size:${isSelected ? 15 : 12}px;font-weight:700;">♥</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

export function MemoryMapTab({
  memories,
  initialSelectedId = null,
  onOpenLightbox,
  onRequestEdit,
  onRequestAddWithMap,
}: MemoryMapTabProps) {
  const { requireWriteAccess } = useAuthGate();
  const { getPartnerName, deleteMemory } = useLoveApp();

  const mappedMemories = useMemo(
    () => memories.filter((m) => typeof m.lat === 'number' && typeof m.lng === 'number'),
    [memories],
  );

  const [selectedId, setSelectedId] = useState<string | null>(
    () => initialSelectedId ?? mappedMemories[0]?.id ?? null,
  );

  useEffect(() => {
    if (initialSelectedId) {
      setSelectedId(initialSelectedId);
    }
  }, [initialSelectedId]);

  const selectedMemory = useMemo(
    () => mappedMemories.find((m) => m.id === selectedId) ?? mappedMemories[0] ?? null,
    [mappedMemories, selectedId],
  );

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const focus = selectedMemory ?? mappedMemories[0];
    const map = L.map(container, {
      center: focus ? [focus.lat!, focus.lng!] : [14.0583, 108.2772],
      zoom: focus ? 12 : 5,
      zoomControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 250);

    const markersLayer = L.layerGroup().addTo(map);
    markersLayerRef.current = markersLayer;
    mapRef.current = map;

    if (!initialSelectedId && mappedMemories.length > 1) {
      const bounds = L.latLngBounds(
        mappedMemories.map((m) => [m.lat!, m.lng!] as [number, number]),
      );
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const mem of mappedMemories) {
      const marker = L.marker([mem.lat!, mem.lng!], {
        icon: createPinIcon(mem.id === selectedMemory?.id),
      });
      marker.on('click', () => {
        setSelectedId(mem.id);
        mapRef.current?.panTo([mem.lat!, mem.lng!], { animate: true });
      });
      marker.addTo(layer);
    }
  }, [mappedMemories, selectedMemory?.id]);

  if (mappedMemories.length === 0) {
    return (
      <div className="glass-card flex flex-col items-center justify-center gap-3 rounded-card p-8 text-center">
        <MapPin className="h-8 w-8 text-primary/75" />
        <p className="text-sm font-medium text-tertiary">
          Chưa có khoảnh khắc nào được gắn vị trí trong mục này
        </p>
        <p className="max-w-md text-xs text-on-surface-variant">
          Bản đồ là tùy chọn mở rộng — bạn có thể thêm vị trí khi tạo khoảnh khắc mới hoặc chỉnh sửa
          một khoảnh khắc cũ để ghim lên bản đồ.
        </p>
        <button
          type="button"
          onClick={() => requireWriteAccess(onRequestAddWithMap)}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-on-primary"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Thêm khoảnh khắc có gắn vị trí</span>
        </button>
      </div>
    );
  }

  const photos = [selectedMemory?.imageBase64, selectedMemory?.extraImageBase64].filter(
    (s): s is string => Boolean(s),
  );

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <div className="overflow-hidden rounded-card border border-white/15 shadow-lg">
          <div ref={mapContainerRef} className="h-[300px] w-full sm:h-[370px]" />
        </div>
      </div>

      <div className="space-y-3 lg:col-span-5">
        {selectedMemory && (
          <div className="glass-card rounded-card p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="tabular-nums inline-block rounded-full bg-secondary/15 px-2.5 py-0.5 text-[11px] font-semibold text-secondary">
                  {formatDisplayDate(selectedMemory.date)}
                </span>
                <h3 className="mt-1.5 font-display text-lg font-semibold text-tertiary">
                  {selectedMemory.title}
                </h3>
                {selectedMemory.placeName && (
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-primary">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{selectedMemory.placeName}</span>
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => requireWriteAccess(() => onRequestEdit(selectedMemory))}
                  aria-label="Sửa khoảnh khắc"
                  className="rounded-full p-1.5 text-on-surface-variant transition hover:text-tertiary"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => requireWriteAccess(() => deleteMemory(selectedMemory.id))}
                  aria-label="Xóa khoảnh khắc"
                  className="rounded-full p-1.5 text-on-surface-variant transition hover:text-error"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {photos.length > 0 && (
              <div className={`mt-3 grid gap-2 ${photos.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {photos.map((src, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onOpenLightbox({ src, title: selectedMemory.title })}
                    className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-white/15"
                  >
                    <img
                      src={src}
                      alt={`${selectedMemory.title} ${idx + 1}`}
                      className="h-full w-full object-cover transition hover:scale-105"
                    />
                  </button>
                ))}
              </div>
            )}

            <p className="mt-3 text-xs leading-relaxed text-on-surface/90">{selectedMemory.story}</p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px] text-on-surface-variant">
              <span>Từ {getPartnerName(selectedMemory.author)}</span>
              <a
                href={buildGoogleMapsDirectionsUrl(selectedMemory.lat!, selectedMemory.lng!)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-secondary hover:underline"
              >
                <Navigation className="h-3 w-3" />
                <span>Chỉ đường Google Maps</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        )}

        <div className="glass-card rounded-card p-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
            Khoảnh khắc có vị trí ({mappedMemories.length})
          </p>
          <div className="warm-scroll max-h-40 space-y-1.5 overflow-y-auto pr-1">
            {mappedMemories.map((mem) => {
              const isActive = mem.id === selectedMemory?.id;
              return (
                <button
                  key={mem.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(mem.id);
                    mapRef.current?.setView([mem.lat!, mem.lng!], 13, { animate: true });
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                    isActive
                      ? 'bg-primary/20 text-primary ring-1 ring-primary/40'
                      : 'bg-white/5 text-on-surface hover:bg-white/10'
                  }`}
                >
                  <span className="truncate font-medium">{mem.title}</span>
                  <span className="tabular-nums shrink-0 text-[10px] text-on-surface-variant">
                    {formatDisplayDate(mem.date)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
