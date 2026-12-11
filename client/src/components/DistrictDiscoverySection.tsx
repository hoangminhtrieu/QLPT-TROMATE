import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Badge from './Badge'
import { ChevronRightIcon, MapPinIcon } from './Icons'
import {
  fetchHcmcDistrictDiscoveryApi,
  HcmcDistrictDiscoveryResponse,
  HcmcDistrictStat,
} from '../services/postApi'

interface DistrictDiscoverySectionProps {
  activeRegion?: string
  compact?: boolean
  title?: string
  subtitle?: string
}

const ZONE_TABS: Array<{ key: 'ALL' | HcmcDistrictStat['zone']; label: string }> = [
  { key: 'ALL', label: 'Tất cả khu vực (22)' },
  { key: 'CENTRAL', label: 'Khu trung tâm' },
  { key: 'EAST_THUDUC', label: 'TP Thủ Đức (Q2 · Q9 · Thủ Đức)' },
  { key: 'SOUTH', label: 'Khu Nam' },
  { key: 'NORTH_WEST', label: 'Khu Bắc & Tây' },
  { key: 'SUBURBAN', label: 'Ngoại thành' },
]

const SAMPLE_WARDS_2025 = [
  'Phường Thảo Điền',
  'Phường Hiệp Bình',
  'Phường Linh Xuân',
  'Phường Tân Hưng',
  'Phường Thạnh Mỹ Tây',
  'Phường Gia Định',
  'Phường Diên Hồng',
  'Phường Tân Sơn Hòa',
  'Phường Hạnh Thông',
  'Xã Nhà Bè',
  'Xã Bình Chánh',
]

function formatFromPrice(minPrice: number | null): string {
  if (minPrice === null || minPrice <= 0) return 'Xem tin khu vực'
  const tr = minPrice / 1_000_000
  return `Từ ${Number.isInteger(tr) ? tr : tr.toFixed(1)} tr/tháng`
}

export default function DistrictDiscoverySection({
  activeRegion,
  compact = false,
  title = 'Khám phá phòng trọ theo khu vực TP.HCM',
  subtitle = 'Bao phủ đầy đủ các quận/huyện quen thuộc, TP Thủ Đức (Quận 2, Quận 9, Thủ Đức cũ) và tra cứu song song theo tên phường/xã hành chính 2025–2026.',
}: DistrictDiscoverySectionProps) {
  const [data, setData] = useState<HcmcDistrictDiscoveryResponse | null>(null)
  const [activeZone, setActiveZone] = useState<'ALL' | HcmcDistrictStat['zone']>('ALL')

  useEffect(() => {
    let cancelled = false
    fetchHcmcDistrictDiscoveryApi()
      .then((res) => {
        if (!cancelled) setData(res)
      })
      .catch(() => {
        if (!cancelled) setData(null)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const visibleAreas = useMemo(() => {
    const list = data?.areas ?? []
    if (activeZone === 'ALL') return list
    return list.filter((a) => a.zone === activeZone)
  }, [data, activeZone])

  if (!data || data.areas.length === 0) {
    return null
  }

  return (
    <section
      aria-labelledby="hcmc-district-discovery-heading"
      className={
        compact
          ? 'rounded-2xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-sm space-y-5'
          : 'space-y-6'
      }
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="text-xs font-bold uppercase tracking-widest text-cyan-700">
              Danh bạ khu vực TP.HCM
            </span>
            {data.demoMode && data.totalDemoListings > 0 && (
              <Badge label={`Chế độ mẫu DEMO · ${data.totalListings} tin`} variant="warning" />
            )}
          </div>
          <h2
            id="hcmc-district-discovery-heading"
            className={compact ? 'text-xl font-bold text-slate-900' : 'text-2xl sm:text-3xl font-bold text-slate-900'}
          >
            {title}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1.5">{subtitle}</p>
        </div>

        <Link
          to="/tim-phong"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F2942] hover:text-cyan-700 transition-colors"
        >
          <span>Mở toàn bộ tin TP.HCM</span>
          <ChevronRightIcon className="w-4 h-4" />
        </Link>
      </div>

      {/* Zone Tabs */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Nhóm khu vực TP.HCM">
        {ZONE_TABS.map((tab) => {
          const isSelected = activeZone === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveZone(tab.key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                isSelected
                  ? 'bg-[#0F2942] text-white border-[#0F2942] shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-cyan-300 hover:text-[#0F2942]'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* District Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
        {visibleAreas.map((area) => {
          const isCurrent =
            Boolean(activeRegion) &&
            area.name.toLowerCase() === activeRegion!.trim().toLowerCase()
          return (
            <Link
              key={area.code}
              to={`/tim-phong?region=${encodeURIComponent(area.name)}`}
              className={`group rounded-2xl border p-4 transition-all flex flex-col justify-between gap-2.5 ${
                isCurrent
                  ? 'bg-cyan-50/80 border-cyan-500 ring-1 ring-cyan-300'
                  : 'bg-white border-slate-200/90 hover:border-cyan-300 hover:shadow-md'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <MapPinIcon className="w-4 h-4 text-cyan-700 shrink-0" />
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-cyan-800 truncate">
                      {area.name}
                    </h3>
                  </div>
                  <span className="shrink-0 rounded-full bg-slate-100 group-hover:bg-cyan-100 px-2.5 py-0.5 text-[11px] font-bold text-[#0F2942]">
                    {area.count} phòng
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                  {area.wards2025.slice(0, 3).join(' · ')}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="font-semibold text-cyan-800">{formatFromPrice(area.minPrice)}</span>
                <span className="inline-flex items-center gap-0.5 font-semibold text-slate-600 group-hover:text-[#0F2942]">
                  <span>Lọc</span>
                  <ChevronRightIcon className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          )
        })}
      </div>

      {/* 2025-2026 Administrative Ward Quick Links */}
      <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 sm:p-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-slate-700 mr-1">
          Tra nhanh phường/xã hiện hành (2025–2026):
        </span>
        {SAMPLE_WARDS_2025.map((ward) => (
          <Link
            key={ward}
            to={`/tim-phong?region=${encodeURIComponent(ward)}`}
            className="rounded-full bg-white hover:bg-cyan-50 border border-slate-200 hover:border-cyan-300 px-3 py-1 text-xs font-medium text-slate-700 hover:text-cyan-900 transition-colors"
          >
            {ward}
          </Link>
        ))}
      </div>
    </section>
  )
}
