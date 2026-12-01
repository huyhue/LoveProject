import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Crosshair,
  ExternalLink,
  ImagePlus,
  MapPin,
  Navigation,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import { formatDisplayDate, getLocalDateKey } from '../../services/dateCalculator';
import { compressImageFile } from '../../services/imageCompressor';
import {
  buildGoogleMapsDirectionsUrl,
  formatCoordinates,
  PlaceSearchResult,
  searchPlacesNominatim,
} from '../../services/mapService';

export interface MemoryMapTabProps {
  readonly showPinForm: boolean;
  readonly onClosePinForm: () => void;
  readonly onOpenLightbox: (image: { src: string; title: string }) => void;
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
  showPinForm,
  onClosePinForm,
  onOpenLightbox,
}: MemoryMapTabProps) {
  const { requireWriteAccess } = useAuthGate();
  const { state, getPartnerName, addMemoryPin, deleteMemoryPin, showToast } = useLoveApp();

  const pins = useMemo(
    () => [...(state.memoryPins ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
    [state.memoryPins],
  );

  const [selectedPinId, setSelectedPinId] = useState<string | null>(() => pins[0]?.id ?? null);
  const selectedPin = useMemo(
    () => pins.find((p) => p.id === selectedPinId) ?? pins[0] ?? null,
    [pins, selectedPinId],
  );

  // New pin composer state
  const [title, setTitle] = useState('');
  const [placeName, setPlaceName] = useState('');
  const [visitDate, setVisitDate] = useState(() => getLocalDateKey());
  const [note, setNote] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: 10.7769,
    lng: 106.7009,
  });
  const [photos, setPhotos] = useState<string[]>([]);
  const [compressing, setCompressing] = useState(false);

  // Place search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PlaceSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const draftMarkerRef = useRef<L.Marker | null>(null);
  const showPinFormRef = useRef(showPinForm);
  showPinFormRef.current = showPinForm;
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: pins[0] ? [pins[0].lat, pins[0].lng] : [14.0583, 108.2772],
      zoom: pins.length > 0 ? 6 : 5,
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

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (!showPinFormRef.current) return;
      setCoords({ lat: e.latlng.lat, lng: e.latlng.lng });
      if (!placeName.trim()) {
        setPlaceName(`Vị trí đã chọn (${formatCoordinates(e.latlng.lat, e.latlng.lng)})`);
      }
    });

    if (pins.length > 1) {
      const bounds = L.latLngBounds(pins.map((p) => [p.lat, p.lng] as [number, number]));
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      draftMarkerRef.current = null;
    };
  }, []);

  // Sync saved pins onto Leaflet layer
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const pin of pins) {
      const marker = L.marker([pin.lat, pin.lng], {
        icon: createPinIcon(pin.id === selectedPin?.id),
      });
      marker.on('click', () => {
        setSelectedPinId(pin.id);
        mapRef.current?.panTo([pin.lat, pin.lng], { animate: true });
      });
      marker.addTo(layer);
    }
  }, [pins, selectedPin?.id]);

  // Show draft marker when pin composer form is open
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (draftMarkerRef.current) {
      draftMarkerRef.current.remove();
      draftMarkerRef.current = null;
    }

    if (showPinForm) {
      const draftIcon = L.divIcon({
        className: 'draft-memory-pin',
        html: '<div style="width:28px;height:28px;border-radius:9999px;background:#a7d7c5;border:2px solid #fff8f2;box-shadow:0 0 0 6px rgba(167,215,197,0.3);display:flex;align-items:center;justify-content:center;color:#150b0f;font-size:14px;font-weight:700;">+</div>',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      draftMarkerRef.current = L.marker([coords.lat, coords.lng], { icon: draftIcon }).addTo(map);
    }
  }, [coords.lat, coords.lng, showPinForm]);

  const handleSearchPlace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const results = await searchPlacesNominatim(searchQuery);
      setSearchResults(results);
      if (results.length === 0) {
        showToast('Không tìm thấy địa điểm khớp, bạn có thể chạm trực tiếp lên bản đồ.', 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không tìm được địa điểm.', 'error');
    } finally {
      setSearching(false);
    }
  };

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      showToast('Thiết bị không hỗ trợ định vị GPS.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCoords(next);
        if (!placeName.trim()) {
          setPlaceName(`Vị trí hiện tại (${formatCoordinates(next.lat, next.lng)})`);
        }
        mapRef.current?.setView([next.lat, next.lng], 15, { animate: true });
        showToast('Đã lấy vị trí GPS hiện tại!', 'success');
      },
      () => {
        showToast('Chưa lấy được GPS. Hãy cấp quyền vị trí hoặc chạm lên bản đồ.', 'error');
      },
    );
  };

  const handleAddPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, Math.max(0, 2 - photos.length));
    if (files.length === 0) return;

    setCompressing(true);
    try {
      const compressed: string[] = [];
      for (const file of files) {
        const dataUrl = await compressImageFile(file, {
          maxDimension: 800,
          maxBytes: 150 * 1024,
        });
        compressed.push(dataUrl);
      }
      setPhotos((prev) => [...prev, ...compressed].slice(0, 2));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không nén được ảnh.', 'error');
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  };

  const handleSubmitPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !placeName.trim()) {
      showToast('Hãy nhập tên kỷ niệm và tên địa điểm nhé.', 'error');
      return;
    }

    addMemoryPin({
      title,
      placeName,
      date: visitDate,
      note,
      lat: coords.lat,
      lng: coords.lng,
      photos,
    });

    setTitle('');
    setPlaceName('');
    setNote('');
    setPhotos([]);
    setSearchResults([]);
    setSearchQuery('');
    onClosePinForm();
    mapRef.current?.setView([coords.lat, coords.lng], 14, { animate: true });
  };

  return (
    <div className="space-y-4">
      {/* Add Pin Composer */}
      {showPinForm && (
        <div className="glass-card animate-fade-in-scale space-y-3 rounded-card p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-primary">
              <MapPin className="h-4 w-4" />
              <span>Ghim địa điểm mới lên bản đồ</span>
            </h3>
            <button
              type="button"
              onClick={onClosePinForm}
              className="text-xs text-on-surface-variant hover:text-tertiary"
            >
              Thu gọn
            </button>
          </div>

          {/* Nominatim search + GPS */}
          <form onSubmit={handleSearchPlace} className="flex flex-wrap gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-on-surface-variant" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên quán, rạp phim, thành phố..."
                className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 pl-8 pr-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="rounded-xl bg-white/15 px-3.5 py-2 text-xs font-medium text-tertiary hover:bg-white/25"
            >
              {searching ? 'Đang tìm...' : 'Tìm'}
            </button>
            <button
              type="button"
              onClick={handleUseCurrentGps}
              className="inline-flex items-center gap-1.5 rounded-xl border border-mint-soft/40 bg-mint-soft/15 px-3 py-2 text-xs font-medium text-mint-soft hover:bg-mint-soft/25"
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span>Vị trí GPS</span>
            </button>
          </form>

          {searchResults.length > 0 && (
            <div className="max-h-36 space-y-1 overflow-y-auto rounded-xl border border-white/10 bg-black/40 p-2">
              {searchResults.map((res) => (
                <button
                  key={res.placeId}
                  type="button"
                  onClick={() => {
                    setCoords({ lat: res.lat, lng: res.lng });
                    setPlaceName(res.displayName.split(',').slice(0, 2).join(', ').trim());
                    setSearchResults([]);
                    mapRef.current?.setView([res.lat, res.lng], 15, { animate: true });
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left text-xs text-on-surface transition hover:bg-white/10"
                >
                  {res.displayName}
                </button>
              ))}
            </div>
          )}

          <p className="text-[11px] text-secondary">
            Mẹo: Chạm trực tiếp vào bản đồ bên dưới để đổi tọa độ ghim (đang chọn:{' '}
            <span className="tabular-nums">{formatCoordinates(coords.lat, coords.lng)}</span>).
          </p>

          <form onSubmit={handleSubmitPin} className="space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Tên kỷ niệm (vd: Buổi xem phim đầu)"
                className="min-h-[40px] rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none sm:col-span-2"
              />
              <input
                type="date"
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
                className="min-h-[40px] rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary focus:border-primary focus:outline-none"
              />
            </div>

            <input
              type="text"
              value={placeName}
              onChange={(e) => setPlaceName(e.target.value)}
              placeholder="Tên địa điểm / quán ăn..."
              className="min-h-[40px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
            />

            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú ngắn về kỷ niệm ở nơi này..."
              className="w-full resize-none rounded-xl border border-white/15 bg-black/35 p-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleAddPhotos}
                  className="hidden"
                />
                {photos.length < 2 && (
                  <button
                    type="button"
                    disabled={compressing}
                    onClick={() => photoInputRef.current?.click()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs text-on-surface hover:bg-white/10"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-secondary" />
                    <span>{compressing ? 'Đang nén...' : `Thêm ảnh (${photos.length}/2)`}</span>
                  </button>
                )}
                {photos.map((src, idx) => (
                  <div key={idx} className="relative h-9 w-9 overflow-hidden rounded-lg border border-white/20">
                    <img src={src} alt="Ảnh ghim" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Bỏ ảnh"
                      className="absolute right-0 top-0 rounded-bl bg-black/70 p-0.5 text-white"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-gradient-to-r from-primary to-secondary px-5 text-xs font-semibold text-on-primary shadow"
              >
                Lưu điểm ghim
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Map + Selected Pin Details */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-card border border-white/15 shadow-lg">
            <div ref={mapContainerRef} className="h-[290px] w-full sm:h-[360px]" />
          </div>
        </div>

        <div className="space-y-3 lg:col-span-5">
          {selectedPin ? (
            <div className="glass-card rounded-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="tabular-nums inline-block rounded-full bg-secondary/15 px-2.5 py-0.5 text-[11px] font-semibold text-secondary">
                    {formatDisplayDate(selectedPin.date)}
                  </span>
                  <h3 className="mt-1.5 font-display text-lg font-semibold text-tertiary">
                    {selectedPin.title}
                  </h3>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-primary">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{selectedPin.placeName}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => requireWriteAccess(() => deleteMemoryPin(selectedPin.id))}
                  aria-label="Xóa điểm ghim"
                  className="rounded-full p-1.5 text-on-surface-variant transition hover:text-error"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {selectedPin.photos.length > 0 && (
                <div
                  className={`mt-3 grid gap-2 ${
                    selectedPin.photos.length === 2 ? 'grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {selectedPin.photos.map((src, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onOpenLightbox({ src, title: selectedPin.title })}
                      className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-white/15"
                    >
                      <img
                        src={src}
                        alt={`${selectedPin.title} ${idx + 1}`}
                        className="h-full w-full object-cover transition hover:scale-105"
                      />
                    </button>
                  ))}
                </div>
              )}

              {selectedPin.note && (
                <p className="mt-3 text-xs leading-relaxed text-on-surface/90">{selectedPin.note}</p>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px] text-on-surface-variant">
                <span>Ghim bởi {getPartnerName(selectedPin.author)}</span>
                <a
                  href={buildGoogleMapsDirectionsUrl(selectedPin.lat, selectedPin.lng)}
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
          ) : (
            <div className="glass-card rounded-card p-6 text-center text-xs text-on-surface-variant">
              Chưa có địa điểm nào được ghim trên bản đồ.
            </div>
          )}

          {/* Quick list of all pins */}
          {pins.length > 0 && (
            <div className="glass-card rounded-card p-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                Các điểm đã đi qua ({pins.length})
              </p>
              <div className="warm-scroll max-h-40 space-y-1.5 overflow-y-auto pr-1">
                {pins.map((pin) => {
                  const isActive = pin.id === selectedPin?.id;
                  return (
                    <button
                      key={pin.id}
                      type="button"
                      onClick={() => {
                        setSelectedPinId(pin.id);
                        mapRef.current?.setView([pin.lat, pin.lng], 13, { animate: true });
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                        isActive
                          ? 'bg-primary/20 text-primary ring-1 ring-primary/40'
                          : 'bg-white/5 text-on-surface hover:bg-white/10'
                      }`}
                    >
                      <span className="truncate font-medium">{pin.title}</span>
                      <span className="tabular-nums shrink-0 text-[10px] text-on-surface-variant">
                        {formatDisplayDate(pin.date)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
