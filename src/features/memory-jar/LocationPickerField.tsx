import { lazy, Suspense, useRef, useState } from 'react';
import { Crosshair, MapPin, Search } from 'lucide-react';
import {
  formatCoordinates,
  PlaceSearchResult,
  searchPlacesNominatim,
} from '../../services/mapService';

const LeafletMapCanvas = lazy(() => import('./LeafletMapCanvas'));

export interface LocationValue {
  enabled: boolean;
  placeName: string;
  lat: number;
  lng: number;
}

export interface LocationPickerFieldProps {
  readonly value: LocationValue;
  readonly onChange: (next: LocationValue) => void;
  readonly onNotify: (text: string, type?: 'success' | 'error' | 'info') => void;
}

export function LocationPickerField({ value, onChange, onNotify }: LocationPickerFieldProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<PlaceSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const valueRef = useRef(value);
  valueRef.current = value;

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const found = await searchPlacesNominatim(searchQuery);
      setResults(found);
      if (found.length === 0) {
        onNotify('Không tìm thấy địa danh khớp — bạn có thể chạm thẳng lên bản đồ.', 'info');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không tìm được địa điểm.', 'error');
    } finally {
      setSearching(false);
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      onNotify('Thiết bị không hỗ trợ GPS.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        onChange({
          ...valueRef.current,
          lat,
          lng,
          placeName:
            valueRef.current.placeName.trim() ||
            `Vị trí hiện tại (${formatCoordinates(lat, lng)})`,
        });
        onNotify('Đã lấy tọa độ GPS hiện tại!', 'success');
      },
      () => {
        onNotify('Chưa lấy được GPS. Hãy cấp quyền hoặc chạm lên bản đồ để chọn.', 'error');
      },
    );
  };

  return (
    <div className="space-y-2.5 rounded-2xl border border-white/10 bg-black/25 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-medium text-tertiary">
          <MapPin className="h-3.5 w-3.5 text-primary" />
          <span>Ghim vị trí lên bản đồ (tùy chọn)</span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={value.enabled}
          onClick={() => onChange({ ...value, enabled: !value.enabled })}
          className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
            value.enabled
              ? 'bg-primary/25 text-primary ring-1 ring-primary/50'
              : 'border border-white/15 bg-white/5 text-on-surface-variant hover:text-tertiary'
          }`}
        >
          {value.enabled ? 'Có ghim bản đồ' : 'Không gắn vị trí'}
        </button>
      </div>

      {value.enabled && (
        <div className="space-y-2.5 pt-1">
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-[180px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-on-surface-variant" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleSearch();
                  }
                }}
                placeholder="Tìm quán ăn, rạp phim, thành phố..."
                className="min-h-[36px] w-full rounded-xl border border-white/15 bg-black/35 pl-8 pr-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={searching}
              onClick={() => void handleSearch()}
              className="rounded-xl bg-white/15 px-3 py-1.5 text-xs font-medium text-tertiary hover:bg-white/25"
            >
              {searching ? 'Đang tìm...' : 'Tìm'}
            </button>
            <button
              type="button"
              onClick={handleUseGps}
              className="inline-flex items-center gap-1 rounded-xl border border-mint-soft/40 bg-mint-soft/15 px-3 py-1.5 text-xs font-medium text-mint-soft hover:bg-mint-soft/25"
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span>GPS</span>
            </button>
          </div>

          {results.length > 0 && (
            <div className="max-h-32 space-y-1 overflow-y-auto rounded-xl border border-white/10 bg-black/45 p-1.5">
              {results.map((res) => (
                <button
                  key={res.placeId}
                  type="button"
                  onClick={() => {
                    const shortName = res.displayName.split(',').slice(0, 2).join(', ').trim();
                    onChange({
                      ...value,
                      lat: res.lat,
                      lng: res.lng,
                      placeName: shortName,
                    });
                    setResults([]);
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left text-[11px] text-on-surface transition hover:bg-white/10"
                >
                  {res.displayName}
                </button>
              ))}
            </div>
          )}

          <input
            type="text"
            value={value.placeName}
            onChange={(e) => onChange({ ...value, placeName: e.target.value })}
            placeholder="Tên địa điểm hiển thị (vd: Đồi chè Cầu Đất, Đà Lạt)..."
            className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
          />

          <div className="overflow-hidden rounded-xl border border-white/15">
            <Suspense
              fallback={
                <div className="flex h-[190px] w-full items-center justify-center bg-black/35 text-xs text-on-surface-variant">
                  Đang tải bản đồ...
                </div>
              }
            >
              <LeafletMapCanvas
                lat={value.lat}
                lng={value.lng}
                onPickCoordinates={(lat, lng) => {
                  const current = valueRef.current;
                  onChange({
                    ...current,
                    lat,
                    lng,
                    placeName:
                      current.placeName.trim() ||
                      `Vị trí đã chọn (${formatCoordinates(lat, lng)})`,
                  });
                }}
              />
            </Suspense>
          </div>
          <p className="text-[11px] text-on-surface-variant">
            Chạm trực tiếp lên bản đồ để dời điểm ghim · Tọa độ:{' '}
            <span className="tabular-nums text-secondary">
              {formatCoordinates(value.lat, value.lng)}
            </span>
          </p>
        </div>
      )}
    </div>
  );
}
