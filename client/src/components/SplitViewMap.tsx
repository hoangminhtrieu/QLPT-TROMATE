import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { MarketplacePost } from '../services/postApi'

interface SplitViewMapProps {
  posts: MarketplacePost[]
  selectedPostId: number | null
  onSelectPost: (postId: number) => void
  center?: { lat: number; lng: number } | null
  radiusKm?: number | null
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatShortPrice(price: number | null): string {
  if (price === null || price <= 0) return 'Xem'
  if (price >= 1_000_000) {
    const tr = price / 1_000_000
    return `${Number.isInteger(tr) ? tr : tr.toFixed(1)} tr`
  }
  return `${Math.round(price / 1000)}k`
}

export default function SplitViewMap({
  posts,
  selectedPostId,
  onSelectPost,
  center,
  radiusKm,
}: SplitViewMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerGroupRef = useRef<L.LayerGroup | null>(null)

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const defaultLat = center?.lat ?? 10.7757
    const defaultLng = center?.lng ?? 106.7004

    const map = L.map(containerRef.current, {
      center: [defaultLat, defaultLng],
      zoom: 12,
      scrollWheelZoom: true,
    })

    // US-101 AC: Required OpenStreetMap attribution
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 18,
    }).addTo(map)

    layerGroupRef.current = L.layerGroup().addTo(map)
    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
      layerGroupRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const group = layerGroupRef.current
    if (!map || !group) return

    group.clearLayers()
    const boundsPoints: L.LatLngExpression[] = []

    if (center) {
      const centerPt: L.LatLngExpression = [center.lat, center.lng]
      boundsPoints.push(centerPt)
      L.circleMarker(centerPt, {
        radius: 7,
        color: '#0F2942',
        fillColor: '#06B6D4',
        fillOpacity: 1,
        weight: 2,
      })
        .bindTooltip('Tâm tìm kiếm')
        .addTo(group)

      if (radiusKm && radiusKm > 0) {
        L.circle(centerPt, {
          radius: radiusKm * 1000,
          color: '#0891B2',
          fillColor: '#06B6D4',
          fillOpacity: 0.08,
          weight: 1.5,
          dashArray: '6 4',
        }).addTo(group)
      }
    }

    // US-102: Price-pin markers synced with listing data (only public non-RENTED posts reach here)
    for (const post of posts) {
      if (post.displayLat == null || post.displayLng == null) continue
      const pt: L.LatLngExpression = [post.displayLat, post.displayLng]
      boundsPoints.push(pt)

      const isSelected = post.id === selectedPostId
      const priceLabel = formatShortPrice(post.price)
      const icon = L.divIcon({
        className: 'tromate-price-pin-wrapper',
        html: `<div style="display:inline-flex;align-items:center;justify-content:center;padding:4px 9px;border-radius:9999px;font-weight:700;font-size:12px;white-space:nowrap;box-shadow:0 2px 8px rgba(15,41,66,0.28);border:2px solid ${
          isSelected ? '#06B6D4' : '#ffffff'
        };background:${isSelected ? '#0F2942' : '#ffffff'};color:${
          isSelected ? '#ffffff' : '#0F2942'
        };">${priceLabel}</div>`,
        iconSize: [64, 28],
        iconAnchor: [32, 14],
      })

      const marker = L.marker(pt, { icon }).addTo(group)
      marker.on('click', () => onSelectPost(post.id))
      marker.bindPopup(
        `<div style="min-width:170px;font-family:sans-serif">
          <div style="font-weight:700;color:#0F2942;font-size:13px;margin-bottom:4px">${escapeHtml(post.title)}</div>
          <div style="font-weight:700;color:#0E7490;font-size:13px">${
            post.price !== null ? escapeHtml(post.price.toLocaleString('vi-VN')) + ' đ/tháng' : 'Tin cộng đồng'
          }</div>
          ${post.distanceLabel ? `<div style="font-size:11px;color:#475569;margin-top:2px">Cách tâm ~${escapeHtml(post.distanceLabel)}</div>` : ''}
          ${post.isLocationBlurred ? `<div style="font-size:10px;color:#64748B;margin-top:2px">Vị trí đã làm mờ bảo vệ chủ trọ</div>` : ''}
        </div>`
      )
      if (isSelected) {
        marker.openPopup()
      }
    }

    if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 14)
    } else if (boundsPoints.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [36, 36], maxZoom: 15 })
    }
  }, [posts, selectedPostId, center, radiusKm, onSelectPost])

  return (
    <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
      <div ref={containerRef} className="w-full h-[460px] lg:h-[620px] z-0" aria-label="Bản đồ tìm phòng TrọMate" />
      <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
        <span>Ghim giá đồng bộ với danh sách · Vị trí phòng được làm mờ để bảo vệ chủ nhà</span>
        <span>Dữ liệu bản đồ &copy; OpenStreetMap contributors</span>
      </div>
    </div>
  )
}
