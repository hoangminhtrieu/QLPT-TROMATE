import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MapPinIcon, SearchIcon } from './Icons'

interface ListingLocationMapProps {
  title: string
  location: string
  price: number | null
  lat: number | null | undefined
  lng: number | null | undefined
  isBlurred?: boolean
  isDemo?: boolean
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export default function ListingLocationMap({
  title,
  location,
  price,
  lat,
  lng,
  isBlurred = true,
  isDemo = false,
}: ListingLocationMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)

  const hasCoords =
    lat !== null &&
    lat !== undefined &&
    lng !== null &&
    lng !== undefined &&
    Number.isFinite(lat) &&
    Number.isFinite(lng)

  useEffect(() => {
    if (!hasCoords || !containerRef.current) return

    if (mapRef.current) {
      mapRef.current.remove()
      mapRef.current = null
    }

    const center: L.LatLngExpression = [lat!, lng!]
    const map = L.map(containerRef.current, {
      center,
      zoom: 15,
      scrollWheelZoom: false,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 18,
    }).addTo(map)

    if (isBlurred) {
      L.circle(center, {
        radius: 200,
        color: '#0891B2',
        fillColor: '#06B6D4',
        fillOpacity: 0.16,
        weight: 2,
        dashArray: '5 4',
      }).addTo(map)
    }

    const priceText =
      price !== null && price > 0 ? `${(price / 1_000_000).toFixed(1).replace(/\.0$/, '')} tr/tháng` : 'Vị trí phòng'

    const icon = L.divIcon({
      className: 'tromate-detail-map-pin',
      html: `<div style="display:inline-flex;align-items:center;justify-content:center;padding:5px 11px;border-radius:9999px;font-weight:700;font-size:12px;white-space:nowrap;box-shadow:0 4px 12px rgba(15,41,66,0.32);border:2px solid #22D3EE;background:#0F2942;color:#ffffff;">${escapeHtml(
        priceText
      )}</div>`,
      iconSize: [96, 30],
      iconAnchor: [48, 15],
    })

    L.marker(center, { icon })
      .addTo(map)
      .bindPopup(
        `<div style="min-width:180px;font-family:sans-serif">
          <div style="font-weight:700;color:#0F2942;font-size:13px;margin-bottom:3px">${escapeHtml(title)}</div>
          <div style="font-size:11px;color:#475569">${escapeHtml(location)}</div>
          <div style="font-size:10px;color:#0E7490;margin-top:4px;font-weight:600">${
            isDemo
              ? 'Tọa độ minh họa khu vực [DEMO]'
              : isBlurred
                ? 'Vị trí làm mờ ~200m bảo vệ quyền riêng tư'
                : 'Tọa độ khu vực tham chiếu'
          }</div>
        </div>`
      )

    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [hasCoords, lat, lng, title, location, price, isBlurred, isDemo])

  return (
    <section
      aria-labelledby="detail-map-heading"
      className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden"
    >
      <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="detail-map-heading" className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <MapPinIcon className="w-5 h-5 text-cyan-700" />
            <span>Vị trí & Bản đồ khu vực</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">{location}</p>
        </div>

        {hasCoords && (
          <Link
            to={`/tim-phong?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}&radiusKm=3`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 hover:bg-cyan-50 border border-slate-200 hover:border-cyan-200 px-3.5 py-2 text-xs font-semibold text-[#0F2942] transition-colors"
          >
            <SearchIcon className="w-3.5 h-3.5 text-cyan-700" />
            <span>Tìm phòng quanh 3 km</span>
          </Link>
        )}
      </div>

      {hasCoords ? (
        <>
          <div
            ref={containerRef}
            className="w-full h-[300px] sm:h-[360px] z-0"
            aria-label="Bản đồ vị trí minh họa phòng trọ"
          />
          <div className="px-5 py-3 bg-slate-50 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              {isDemo
                ? 'Vị trí minh họa theo phường/quận [DEMO] — không đại diện số nhà kinh doanh thật.'
                : 'Vòng tròn xanh ~200m bảo vệ địa chỉ chính xác của khu trọ trước khi hẹn xem phòng.'}
            </span>
            <span>Bản đồ &copy; OpenStreetMap contributors</span>
          </div>
        </>
      ) : (
        <div className="p-6 text-sm text-slate-600 bg-slate-50">
          Người đăng chưa ghim tọa độ bản đồ cho tin này. Bạn có thể tìm theo khu vực{' '}
          <Link
            to={`/tim-phong?region=${encodeURIComponent(location.split(',')[0] || location)}`}
            className="font-semibold text-cyan-700 hover:underline"
          >
            tại trang Tìm phòng
          </Link>
          .
        </div>
      )}
    </section>
  )
}
