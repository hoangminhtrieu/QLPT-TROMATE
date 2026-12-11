import { FormEvent, useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../components/Layout'
import Badge from '../components/Badge'
import Button from '../components/Button'
import Card from '../components/Card'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import ModalDialog from '../components/ModalDialog'
import Skeleton from '../components/Skeleton'
import { CheckCircleIcon, ClockIcon, MapPinIcon, SearchIcon, ShieldCheckIcon } from '../components/Icons'
import {
  AuditedSourcePolicyItem,
  discoverOsmHcmcListingsApi,
  fetchListingImportsApi,
  ImportStatus,
  ListingImportItem,
  registerListingImportApi,
  ReusePermission,
  transitionListingImportApi,
  VerificationStatus,
} from '../services/opsApi'

const IMPORT_STAGE_META: Record<
  ImportStatus,
  { label: string; variant: 'neutral' | 'info' | 'warning' | 'cyan' | 'success' | 'error'; next?: ImportStatus }
> = {
  DISCOVERED: { label: '1. Mới phát hiện (DISCOVERED)', variant: 'info', next: 'PENDING_PERMISSION' },
  PENDING_PERMISSION: { label: '2. Chờ quyền sử dụng (PENDING_PERMISSION)', variant: 'warning', next: 'PENDING_VERIFICATION' },
  PENDING_VERIFICATION: { label: '3. Chờ xác minh (PENDING_VERIFICATION)', variant: 'cyan', next: 'APPROVED' },
  APPROVED: { label: '4. Đã duyệt (APPROVED)', variant: 'success', next: 'PUBLISHED' },
  PUBLISHED: { label: '5. Đã xuất bản (PUBLISHED)', variant: 'success' },
  REJECTED: { label: 'Đã từ chối (REJECTED)', variant: 'error' },
}

const PERMISSION_META: Record<
  ReusePermission,
  { label: string; variant: 'neutral' | 'error' | 'warning' | 'cyan' | 'success' }
> = {
  UNKNOWN: { label: 'Chưa xác định', variant: 'neutral' },
  PROHIBITED: { label: 'Cấm sao chép / tái đăng', variant: 'error' },
  METADATA_REFERENCE_ONLY: { label: 'Chỉ lưu URL tham khảo', variant: 'warning' },
  OPEN_DATA_ATTRIBUTION: { label: 'Dữ liệu mở có ghi nguồn (ODbL)', variant: 'cyan' },
  OWNER_CONSENT_GRANTED: { label: 'Chủ sở hữu cấp phép văn bản', variant: 'success' },
}

const VERIFY_META: Record<
  VerificationStatus,
  { label: string; variant: 'neutral' | 'warning' | 'success' | 'error' }
> = {
  UNVERIFIED: { label: 'Chưa xác minh', variant: 'neutral' },
  IN_PROGRESS: { label: 'Đang xác minh', variant: 'warning' },
  VERIFIED: { label: 'Đã xác minh nguồn & phòng', variant: 'success' },
  REJECTED: { label: 'Không đạt xác minh', variant: 'error' },
}

const HCMC_DISCOVERY_AREAS = [
  '',
  'TP Thủ Đức',
  'Quận 1',
  'Quận 3',
  'Quận 5',
  'Quận 7',
  'Quận 10',
  'Bình Thạnh',
  'Phú Nhuận',
  'Tân Bình',
  'Gò Vấp',
]

export default function AdminListingImportsPage() {
  const [items, setItems] = useState<ListingImportItem[]>([])
  const [auditedSources, setAuditedSources] = useState<AuditedSourcePolicyItem[]>([])
  const [summary, setSummary] = useState<Record<string, number>>({})
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Filters
  const [filterStatus, setFilterStatus] = useState('')
  const [filterPermission, setFilterPermission] = useState('')
  const [filterVerification, setFilterVerification] = useState('')
  const [filterQuery, setFilterQuery] = useState('')
  const [showSourcesMatrix, setShowSourcesMatrix] = useState(true)

  // Small-batch OpenStreetMap discovery controls
  const [osmArea, setOsmArea] = useState('')
  const [osmLimit, setOsmLimit] = useState(6)
  const [discoveringOsm, setDiscoveringOsm] = useState(false)

  // Register Reference / Partner modal
  const [registerOpen, setRegisterOpen] = useState(false)
  const [regUrl, setRegUrl] = useState('')
  const [regSourceName, setRegSourceName] = useState('')
  const [regExtId, setRegExtId] = useState('')
  const [regTitle, setRegTitle] = useState('')
  const [regDistrict, setRegDistrict] = useState('Phường Tân Hưng, Quận 7, TP.HCM')
  const [regPrice, setRegPrice] = useState('')
  const [regArea, setRegArea] = useState('')
  const [regAmenities, setRegAmenities] = useState('Wi-Fi, Chỗ để xe')
  const [regPermission, setRegPermission] = useState<ReusePermission>('UNKNOWN')
  const [regEvidence, setRegEvidence] = useState('')
  const [submittingReg, setSubmittingReg] = useState(false)

  // Transition modal
  const [activeItem, setActiveItem] = useState<ListingImportItem | null>(null)
  const [targetStage, setTargetStage] = useState<ImportStatus>('PENDING_PERMISSION')
  const [transPermission, setTransPermission] = useState<ReusePermission>('UNKNOWN')
  const [transEvidence, setTransEvidence] = useState('')
  const [transVerifyStatus, setTransVerifyStatus] = useState<VerificationStatus>('UNVERIFIED')
  const [transVerifyNote, setTransVerifyNote] = useState('')
  const [transPrice, setTransPrice] = useState('')
  const [transArea, setTransArea] = useState('')
  const [transRejectReason, setTransRejectReason] = useState('')
  const [submittingTrans, setSubmittingTrans] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetchListingImportsApi({
        importStatus: filterStatus || undefined,
        reusePermission: filterPermission || undefined,
        verificationStatus: filterVerification || undefined,
        q: filterQuery.trim() || undefined,
        page,
      })
      setItems(res.items)
      setTotal(res.total)
      setHasMore(res.hasMore)
      setSummary(res.summary)
      setAuditedSources(res.auditedSources)
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể tải danh sách nguồn tin thu thập')
    } finally {
      setLoading(false)
    }
  }, [filterStatus, filterPermission, filterVerification, filterQuery, page])

  useEffect(() => {
    void load()
  }, [load])

  async function handleDiscoverOsm() {
    setDiscoveringOsm(true)
    setError(null)
    setNotice(null)
    try {
      const res = await discoverOsmHcmcListingsApi({
        limit: osmLimit,
        areaFilter: osmArea || undefined,
      })
      setNotice(
        `Quét dữ liệu mở OpenStreetMap (ODbL 1.0) hoàn tất: tìm thấy ${res.fetchedCount} địa điểm, nhập mới ${res.insertedCount} bản ghi (DISCOVERED), bỏ qua ${res.duplicateCount} bản ghi trùng.`
      )
      await load()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể truy vấn OpenStreetMap Overpass lúc này')
    } finally {
      setDiscoveringOsm(false)
    }
  }

  async function handleRegisterSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmittingReg(true)
    setError(null)
    setNotice(null)
    try {
      const res = await registerListingImportApi({
        sourceUrl: regUrl.trim(),
        sourceName: regSourceName.trim() || undefined,
        externalListingId: regExtId.trim() || undefined,
        title: regTitle.trim(),
        districtWard: regDistrict.trim(),
        price: regPrice ? Number(regPrice) : null,
        area: regArea ? Number(regArea) : null,
        amenities: regAmenities
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        reusePermission: regPermission,
        permissionEvidence: regEvidence.trim() || undefined,
      })
      setRegisterOpen(false)
      setRegUrl('')
      setRegTitle('')
      setRegExtId('')
      setRegEvidence('')
      setNotice(
        res.insertedCount > 0
          ? 'Đã ghi nhận bản ghi vào hàng đợi DISCOVERED (đã tự động lọc bỏ SĐT/email và áp dụng chính sách quyền của nguồn).'
          : 'Bản ghi trùng lặp (URL / mã tin / thuộc tính) — đã cập nhật thời gian kiểm tra (lastCheckedAt), không tạo bản ghi trùng.'
      )
      await load()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể ghi nhận nguồn tin')
    } finally {
      setSubmittingReg(false)
    }
  }

  function openTransitionModal(item: ListingImportItem, stage: ImportStatus) {
    setActiveItem(item)
    setTargetStage(stage)
    setTransPermission(item.reusePermission)
    setTransEvidence(item.permissionEvidence || '')
    setTransVerifyStatus(
      stage === 'APPROVED' ? 'VERIFIED' : item.verificationStatus === 'UNVERIFIED' ? 'IN_PROGRESS' : item.verificationStatus
    )
    setTransVerifyNote(item.verificationNote || '')
    setTransPrice(item.price !== null ? String(item.price) : '')
    setTransArea(item.area !== null ? String(item.area) : '')
    setTransRejectReason('')
  }

  async function handleTransitionSubmit(e: FormEvent) {
    e.preventDefault()
    if (!activeItem) return
    setSubmittingTrans(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await transitionListingImportApi(activeItem.id, {
        targetStatus: targetStage,
        reusePermission: transPermission,
        permissionEvidence: transEvidence.trim() || undefined,
        verificationStatus: transVerifyStatus,
        verificationNote: transVerifyNote.trim() || undefined,
        price: transPrice ? Number(transPrice) : null,
        area: transArea ? Number(transArea) : null,
        rejectionReason: transRejectReason.trim() || undefined,
      })
      setActiveItem(null)
      setNotice(
        `Đã chuyển bản ghi #${updated.id} sang trạng thái ${updated.importStatus}${
          updated.publishedPostId ? ` (Bài đăng công khai #${updated.publishedPostId})` : ''
        }.`
      )
      await load()
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Không thể chuyển trạng thái bản ghi')
    } finally {
      setSubmittingTrans(false)
    }
  }

  const stageCards: Array<{ key: string; label: string; count: number }> = [
    { key: '', label: 'Tất cả bản ghi', count: summary.totalAll ?? 0 },
    { key: 'DISCOVERED', label: '1. Mới phát hiện', count: summary.DISCOVERED ?? 0 },
    { key: 'PENDING_PERMISSION', label: '2. Chờ quyền', count: summary.PENDING_PERMISSION ?? 0 },
    { key: 'PENDING_VERIFICATION', label: '3. Chờ xác minh', count: summary.PENDING_VERIFICATION ?? 0 },
    { key: 'APPROVED', label: '4. Đã duyệt', count: summary.APPROVED ?? 0 },
    { key: 'PUBLISHED', label: '5. Đã xuất bản', count: summary.PUBLISHED ?? 0 },
    { key: 'REJECTED', label: 'Từ chối', count: summary.REJECTED ?? 0 },
  ]

  return (
    <Layout
      role="admin"
      breadcrumbs={[
        { label: 'Bảng điều khiển', to: '/dashboard' },
        { label: 'Thu thập & Kiểm duyệt nguồn tin' },
      ]}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <Badge label="Quản trị tuân thủ dữ liệu" variant="cyan" />
              <Badge label="Tách biệt 300 tin DEMO & tin chính chủ" variant="success" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Thu thập & Kiểm duyệt nguồn tin phòng trọ
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Mọi nguồn dữ liệu bên ngoài đều kiểm tra <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">robots.txt</code>, giới hạn tốc độ, tự động loại bỏ ảnh/mô tả dài/SĐT cá nhân và bắt buộc đi qua đủ 5 bước kiểm duyệt trước khi xuất bản.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => setShowSourcesMatrix((v) => !v)}
            >
              {showSourcesMatrix ? 'Ẩn ma trận nguồn dữ liệu' : 'Xem ma trận nguồn dữ liệu'}
            </Button>
            <Button variant="primary" onClick={() => setRegisterOpen(true)}>
              + Ghi nhận nguồn đối tác / URL tham khảo
            </Button>
          </div>
        </div>

        {error && <ErrorMessage message={error} />}
        {notice && (
          <div
            role="status"
            className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 font-medium"
          >
            {notice}
          </div>
        )}

        {/* Stage Summary Filter Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {stageCards.map((sc) => {
            const active = filterStatus === sc.key
            return (
              <button
                key={sc.key || 'ALL'}
                type="button"
                onClick={() => {
                  setPage(1)
                  setFilterStatus(sc.key)
                }}
                className={`rounded-2xl border p-3.5 text-left transition-all ${
                  active
                    ? 'bg-[#0F2942] text-white border-[#0F2942] shadow-md'
                    : 'bg-white text-slate-800 border-slate-200/90 hover:border-cyan-300'
                }`}
              >
                <p className={`text-[11px] font-semibold ${active ? 'text-cyan-300' : 'text-slate-500'}`}>
                  {sc.label}
                </p>
                <p className={`text-2xl font-extrabold mt-1 ${active ? 'text-white' : 'text-slate-900'}`}>
                  {sc.count}
                </p>
              </button>
            )
          })}
        </div>

        {/* Small-Batch Legal OpenStreetMap (ODbL) Discovery Runner */}
        <Card title="Quét thử nghiệm lô nhỏ — Dữ liệu mở OpenStreetMap TP.HCM (ODbL 1.0)">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 min-w-[260px]">
              <div>
                <label htmlFor="osm-area" className="label">
                  Địa bàn truy vấn tại TP.HCM
                </label>
                <select
                  id="osm-area"
                  value={osmArea}
                  onChange={(e) => setOsmArea(e.target.value)}
                  className="input-field bg-slate-50"
                >
                  {HCMC_DISCOVERY_AREAS.map((a) => (
                    <option key={a || 'ALL'} value={a}>
                      {a || 'Toàn TP.HCM (Ký túc xá & Tòa nhà căn hộ)'}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="osm-limit" className="label">
                  Giới hạn lô an toàn (tối đa 10)
                </label>
                <select
                  id="osm-limit"
                  value={osmLimit}
                  onChange={(e) => setOsmLimit(Number(e.target.value))}
                  className="input-field bg-slate-50"
                >
                  <option value={4}>4 địa điểm / lượt</option>
                  <option value={6}>6 địa điểm / lượt</option>
                  <option value={8}>8 địa điểm / lượt</option>
                </select>
              </div>
            </div>

            <Button onClick={() => void handleDiscoverOsm()} loading={discoveringOsm}>
              <span className="inline-flex items-center gap-2">
                <SearchIcon className="w-4 h-4" />
                <span>Chạy quét thử OpenStreetMap (ODbL)</span>
              </span>
            </Button>
          </div>
          <p className="text-xs text-slate-500 mt-3">
            Tuân thủ Fair Use Policy & <code className="bg-slate-100 px-1 rounded">robots.txt</code> của Overpass API; tự động loại bỏ trường <code className="bg-slate-100 px-1 rounded">phone</code>, <code className="bg-slate-100 px-1 rounded">email</code>, <code className="bg-slate-100 px-1 rounded">image</code>; không tự động xuất bản lên Marketplace.
          </p>
        </Card>

        {/* Audited HCMC Source Compliance Matrix */}
        {showSourcesMatrix && auditedSources.length > 0 && (
          <Card title="Ma trận kiểm tra điều khoản sử dụng & robots.txt các nguồn tin TP.HCM">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase">
                    <th className="py-2.5 pr-3">Nguồn dữ liệu</th>
                    <th className="py-2.5 px-3">Chính sách thu thập</th>
                    <th className="py-2.5 px-3">Giấy phép / Điều khoản & robots.txt</th>
                    <th className="py-2.5 pl-3">Quy tắc xử lý trên TrọMate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditedSources.map((src) => (
                    <tr key={src.key} className="align-top">
                      <td className="py-3 pr-3 font-bold text-slate-900 whitespace-nowrap">
                        <div>{src.sourceName}</div>
                        <div className="text-[11px] font-normal text-slate-500">{src.domains[0]}</div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {src.policy === 'ALLOWED_OPEN_DATA' ? (
                          <Badge label="Cho phép (Open Data)" variant="success" />
                        ) : src.policy === 'ALLOWED_WITH_CONSENT' ? (
                          <Badge label="Cần chủ nhà cấp phép" variant="cyan" />
                        ) : (
                          <Badge label="Cấm cào / Khóa xuất bản" variant="error" />
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 max-w-xs">
                        <p className="font-semibold text-slate-800">{src.licenseOrTerms}</p>
                        <p className="text-slate-500 mt-0.5">{src.robotsTxtFinding}</p>
                      </td>
                      <td className="py-3 pl-3 text-xs text-slate-700 max-w-md">{src.complianceSummary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* Filter Bar */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="flt-search" className="label">
              Tìm theo tiêu đề / quận / URL
            </label>
            <input
              id="flt-search"
              type="search"
              value={filterQuery}
              onChange={(e) => {
                setPage(1)
                setFilterQuery(e.target.value)
              }}
              placeholder="Nhập tên, quận/phường hoặc mã ngoài..."
              className="input-field bg-slate-50"
            />
          </div>

          <div>
            <label htmlFor="flt-stage" className="label">
              Bước quy trình (importStatus)
            </label>
            <select
              id="flt-stage"
              value={filterStatus}
              onChange={(e) => {
                setPage(1)
                setFilterStatus(e.target.value)
              }}
              className="input-field bg-slate-50"
            >
              <option value="">Tất cả bước</option>
              <option value="DISCOVERED">DISCOVERED</option>
              <option value="PENDING_PERMISSION">PENDING_PERMISSION</option>
              <option value="PENDING_VERIFICATION">PENDING_VERIFICATION</option>
              <option value="APPROVED">APPROVED</option>
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="REJECTED">REJECTED</option>
            </select>
          </div>

          <div>
            <label htmlFor="flt-perm" className="label">
              Quyền sử dụng (reusePermission)
            </label>
            <select
              id="flt-perm"
              value={filterPermission}
              onChange={(e) => {
                setPage(1)
                setFilterPermission(e.target.value)
              }}
              className="input-field bg-slate-50"
            >
              <option value="">Tất cả quyền</option>
              <option value="OPEN_DATA_ATTRIBUTION">OPEN_DATA_ATTRIBUTION</option>
              <option value="OWNER_CONSENT_GRANTED">OWNER_CONSENT_GRANTED</option>
              <option value="METADATA_REFERENCE_ONLY">METADATA_REFERENCE_ONLY</option>
              <option value="PROHIBITED">PROHIBITED</option>
              <option value="UNKNOWN">UNKNOWN</option>
            </select>
          </div>

          <div>
            <label htmlFor="flt-verify" className="label">
              Trạng thái xác minh (verificationStatus)
            </label>
            <select
              id="flt-verify"
              value={filterVerification}
              onChange={(e) => {
                setPage(1)
                setFilterVerification(e.target.value)
              }}
              className="input-field bg-slate-50"
            >
              <option value="">Tất cả xác minh</option>
              <option value="UNVERIFIED">UNVERIFIED</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="VERIFIED">VERIFIED</option>
              <option value="REJECTED">REJECTED</option>
            </select>
          </div>
        </div>

        {/* Discovered Listings Pipeline List */}
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-28 w-full rounded-2xl" />
            <Skeleton className="h-28 w-full rounded-2xl" />
          </div>
        ) : items.length === 0 ? (
          <Card>
            <EmptyState
              title="Chưa có bản ghi nguồn tin nào khớp bộ lọc"
              description="Bạn có thể bấm 'Chạy quét thử OpenStreetMap (ODbL)' ở trên để thu thập lô nhỏ địa điểm lưu trú thực tế tại TP.HCM."
            />
          </Card>
        ) : (
          <div className="space-y-4">
            <p className="text-xs font-semibold text-slate-600">
              Hiển thị <strong>{items.length}</strong> / <strong>{total}</strong> bản ghi trong pipeline kiểm duyệt
            </p>

            {items.map((item) => {
              const stageMeta = IMPORT_STAGE_META[item.importStatus] || {
                label: item.importStatus,
                variant: 'neutral' as const,
              }
              const permMeta = PERMISSION_META[item.reusePermission] || {
                label: item.reusePermission,
                variant: 'neutral' as const,
              }
              const verMeta = VERIFY_META[item.verificationStatus] || {
                label: item.verificationStatus,
                variant: 'neutral' as const,
              }

              return (
                <Card key={item.id}>
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-2.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge label={stageMeta.label} variant={stageMeta.variant} />
                        <Badge label={permMeta.label} variant={permMeta.variant} />
                        <Badge label={verMeta.label} variant={verMeta.variant} />
                        <span className="text-xs text-slate-400">#{item.id}</span>
                      </div>

                      <h2 className="text-base sm:text-lg font-bold text-slate-900">{item.title}</h2>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                          <MapPinIcon className="w-3.5 h-3.5 text-cyan-700" />
                          <span>{item.districtWard}</span>
                        </span>
                        <span>
                          Giá:{' '}
                          <strong className="text-slate-900">
                            {item.price !== null ? `${item.price.toLocaleString('vi-VN')} đ/tháng` : 'Chờ xác minh'}
                          </strong>
                        </span>
                        <span>
                          Diện tích:{' '}
                          <strong className="text-slate-900">
                            {item.area !== null ? `${item.area} m²` : 'Chờ xác minh'}
                          </strong>
                        </span>
                      </div>

                      <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-slate-800">
                            Nguồn: {item.sourceName} · Mã ngoài: <code>{item.externalListingId}</code>
                          </span>
                          <a
                            href={item.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-cyan-700 hover:underline truncate max-w-xs sm:max-w-md"
                          >
                            {item.sourceUrl}
                          </a>
                        </div>
                        {item.attributionNote && (
                          <p className="text-slate-600">Ghi nhận bản quyền: {item.attributionNote}</p>
                        )}
                        {item.permissionEvidence && (
                          <p className="text-slate-600">Bằng chứng quyền: {item.permissionEvidence}</p>
                        )}
                        {item.verificationNote && (
                          <p className="text-emerald-800 font-medium">Biên bản xác minh: {item.verificationNote}</p>
                        )}
                        {item.rejectionReason && (
                          <p className="text-rose-700 font-medium">Lý do từ chối: {item.rejectionReason}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 pt-1">
                          <span className="inline-flex items-center gap-1">
                            <ClockIcon className="w-3 h-3" />
                            <span>Thu thập: {new Date(item.collectedAt).toLocaleString('vi-VN')}</span>
                          </span>
                          <span>Kiểm tra gần nhất: {new Date(item.lastCheckedAt).toLocaleString('vi-VN')}</span>
                        </div>
                      </div>

                      {item.amenities.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {item.amenities.map((am) => (
                            <span
                              key={am}
                              className="rounded-full bg-cyan-50 border border-cyan-100 px-2.5 py-0.5 text-[11px] font-medium text-cyan-900"
                            >
                              {am}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Stage Actions */}
                    <div className="flex flex-row lg:flex-col items-stretch gap-2 shrink-0 lg:w-52">
                      {stageMeta.next && (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => openTransitionModal(item, stageMeta.next!)}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <ShieldCheckIcon className="w-4 h-4" />
                            <span>Chuyển → {stageMeta.next}</span>
                          </span>
                        </Button>
                      )}

                      {item.importStatus !== 'PUBLISHED' && item.importStatus !== 'REJECTED' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openTransitionModal(item, 'REJECTED')}
                          className="text-rose-700"
                        >
                          Từ chối / Khóa bản ghi
                        </Button>
                      )}

                      {item.publishedPostId && (
                        <Link
                          to={`/posts/${item.publishedPostId}`}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 text-xs font-bold transition-colors"
                        >
                          <CheckCircleIcon className="w-4 h-4" />
                          <span>Xem bài đã đăng #{item.publishedPostId}</span>
                        </Link>
                      )}
                    </div>
                  </div>
                </Card>
              )
            })}

            {(page > 1 || hasMore) && (
              <div className="flex justify-between pt-2">
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Trang trước
                </Button>
                <span className="text-xs text-slate-500 self-center">Trang {page}</span>
                <Button variant="secondary" size="sm" disabled={!hasMore} onClick={() => setPage((p) => p + 1)}>
                  Trang sau
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Modal: Register Reference URL or Consented Partner Item */}
        {registerOpen && (
          <ModalDialog
            isOpen={registerOpen}
            onClose={() => setRegisterOpen(false)}
            title="Ghi nhận nguồn đối tác cấp phép hoặc URL tham khảo"
          >
            <form onSubmit={(e) => void handleRegisterSubmit(e)} className="space-y-3.5">
              <div className="form-group">
                <label htmlFor="reg-url" className="label">
                  URL nguồn gốc (sourceUrl) *
                </label>
                <input
                  id="reg-url"
                  type="url"
                  required
                  value={regUrl}
                  onChange={(e) => setRegUrl(e.target.value)}
                  placeholder="https://partner.tromate.local/listings/q7-101"
                  className="input-field"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="form-group">
                  <label htmlFor="reg-source" className="label">
                    Tên nguồn (sourceName)
                  </label>
                  <input
                    id="reg-source"
                    type="text"
                    value={regSourceName}
                    onChange={(e) => setRegSourceName(e.target.value)}
                    placeholder="Tự nhận diện theo tên miền nếu để trống"
                    className="input-field"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="reg-extid" className="label">
                    Mã tin ngoài (externalListingId)
                  </label>
                  <input
                    id="reg-extid"
                    type="text"
                    value={regExtId}
                    onChange={(e) => setRegExtId(e.target.value)}
                    placeholder="VD: PT-2026-01"
                    className="input-field"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="reg-title" className="label">
                  Tiêu đề tóm tắt (không chép mô tả dài / SĐT) *
                </label>
                <input
                  id="reg-title"
                  type="text"
                  required
                  value={regTitle}
                  onChange={(e) => setRegTitle(e.target.value)}
                  placeholder="Phòng ký túc xá đối tác Khu Nam"
                  className="input-field"
                />
              </div>

              <div className="form-group">
                <label htmlFor="reg-district" className="label">
                  Quận / Phường tại TP.HCM (district/ward) *
                </label>
                <input
                  id="reg-district"
                  type="text"
                  required
                  value={regDistrict}
                  onChange={(e) => setRegDistrict(e.target.value)}
                  className="input-field"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="form-group">
                  <label htmlFor="reg-price" className="label">
                    Giá tham khảo (đ/tháng)
                  </label>
                  <input
                    id="reg-price"
                    type="number"
                    min={0}
                    value={regPrice}
                    onChange={(e) => setRegPrice(e.target.value)}
                    placeholder="3500000"
                    className="input-field"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="reg-area" className="label">
                    Diện tích (m²)
                  </label>
                  <input
                    id="reg-area"
                    type="number"
                    min={0}
                    value={regArea}
                    onChange={(e) => setRegArea(e.target.value)}
                    placeholder="22"
                    className="input-field"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="reg-perm" className="label">
                  Trạng thái quyền tái sử dụng (reusePermission)
                </label>
                <select
                  id="reg-perm"
                  value={regPermission}
                  onChange={(e) => setRegPermission(e.target.value as ReusePermission)}
                  className="input-field"
                >
                  <option value="UNKNOWN">UNKNOWN — Chưa xác nhận quyền</option>
                  <option value="METADATA_REFERENCE_ONLY">METADATA_REFERENCE_ONLY — Chỉ lưu URL tham khảo</option>
                  <option value="PROHIBITED">PROHIBITED — Nguồn cấm tái sử dụng</option>
                  <option value="OPEN_DATA_ATTRIBUTION">OPEN_DATA_ATTRIBUTION — Dữ liệu mở có ghi nguồn</option>
                  <option value="OWNER_CONSENT_GRANTED">OWNER_CONSENT_GRANTED — Chủ nhà đã đồng ý bằng văn bản</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="reg-evidence" className="label">
                  Bằng chứng quyền sử dụng / Giấy phép
                </label>
                <input
                  id="reg-evidence"
                  type="text"
                  value={regEvidence}
                  onChange={(e) => setRegEvidence(e.target.value)}
                  placeholder="Mã văn bản đồng ý hoặc URL giấy phép ODbL/CC-BY..."
                  className="input-field"
                />
              </div>

              <div className="form-group">
                <label htmlFor="reg-am" className="label">
                  Tiện ích (phân cách bằng dấu phẩy)
                </label>
                <input
                  id="reg-am"
                  type="text"
                  value={regAmenities}
                  onChange={(e) => setRegAmenities(e.target.value)}
                  className="input-field"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setRegisterOpen(false)}>
                  Hủy
                </Button>
                <Button type="submit" loading={submittingReg}>
                  Lưu vào DISCOVERED
                </Button>
              </div>
            </form>
          </ModalDialog>
        )}

        {/* Modal: Strict Stage Transition */}
        {activeItem && (
          <ModalDialog
            isOpen={Boolean(activeItem)}
            onClose={() => setActiveItem(null)}
            title={`Chuyển bước kiểm duyệt #${activeItem.id}: ${activeItem.importStatus} → ${targetStage}`}
          >
            <form onSubmit={(e) => void handleTransitionSubmit(e)} className="space-y-4">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
                <p className="font-bold text-slate-900">{activeItem.title}</p>
                <p className="text-slate-600">Nguồn: {activeItem.sourceName}</p>
              </div>

              {targetStage === 'REJECTED' ? (
                <div className="form-group">
                  <label htmlFor="tr-reject" className="label">
                    Lý do từ chối / khóa bản ghi *
                  </label>
                  <textarea
                    id="tr-reject"
                    rows={3}
                    required
                    value={transRejectReason}
                    onChange={(e) => setTransRejectReason(e.target.value)}
                    placeholder="VD: Nguồn không cấp quyền tái sử dụng nội dung hoặc phòng không còn trống..."
                    className="input-field"
                  />
                </div>
              ) : (
                <>
                  <div className="form-group">
                    <label htmlFor="tr-perm" className="label">
                      Quyền tái sử dụng (reusePermission)
                    </label>
                    <select
                      id="tr-perm"
                      value={transPermission}
                      onChange={(e) => setTransPermission(e.target.value as ReusePermission)}
                      className="input-field"
                    >
                      <option value="UNKNOWN">UNKNOWN</option>
                      <option value="PROHIBITED">PROHIBITED</option>
                      <option value="METADATA_REFERENCE_ONLY">METADATA_REFERENCE_ONLY</option>
                      <option value="OPEN_DATA_ATTRIBUTION">OPEN_DATA_ATTRIBUTION</option>
                      <option value="OWNER_CONSENT_GRANTED">OWNER_CONSENT_GRANTED</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="tr-evidence" className="label">
                      Bằng chứng giấy phép / văn bản đồng ý (bắt buộc từ bước PENDING_VERIFICATION)
                    </label>
                    <input
                      id="tr-evidence"
                      type="text"
                      value={transEvidence}
                      onChange={(e) => setTransEvidence(e.target.value)}
                      placeholder="Giấy phép ODbL 1.0 hoặc mã biên bản đồng ý của chủ trọ..."
                      className="input-field"
                    />
                  </div>

                  {(targetStage === 'APPROVED' || targetStage === 'PUBLISHED') && (
                    <>
                      <div className="form-group">
                        <label htmlFor="tr-ver-status" className="label">
                          Trạng thái xác minh nguồn & phòng trống
                        </label>
                        <select
                          id="tr-ver-status"
                          value={transVerifyStatus}
                          onChange={(e) => setTransVerifyStatus(e.target.value as VerificationStatus)}
                          className="input-field"
                        >
                          <option value="IN_PROGRESS">IN_PROGRESS — Đang xác minh</option>
                          <option value="VERIFIED">VERIFIED — Đã xác minh thực tế</option>
                          <option value="REJECTED">REJECTED — Không đạt</option>
                        </select>
                      </div>

                      <div className="form-group">
                        <label htmlFor="tr-ver-note" className="label">
                          Biên bản xác minh nguồn & tình trạng phòng *
                        </label>
                        <textarea
                          id="tr-ver-note"
                          rows={2}
                          value={transVerifyNote}
                          onChange={(e) => setTransVerifyNote(e.target.value)}
                          placeholder="Ghi rõ cách xác minh nguồn dữ liệu, tình trạng còn phòng và đơn giá..."
                          className="input-field"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="form-group">
                          <label htmlFor="tr-price" className="label">
                            Giá thuê đã xác minh (đ/tháng)
                          </label>
                          <input
                            id="tr-price"
                            type="number"
                            min={0}
                            value={transPrice}
                            onChange={(e) => setTransPrice(e.target.value)}
                            placeholder="3200000"
                            className="input-field"
                          />
                        </div>
                        <div className="form-group">
                          <label htmlFor="tr-area" className="label">
                            Diện tích đã xác minh (m²)
                          </label>
                          <input
                            id="tr-area"
                            type="number"
                            min={0}
                            value={transArea}
                            onChange={(e) => setTransArea(e.target.value)}
                            placeholder="20"
                            className="input-field"
                          />
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setActiveItem(null)}>
                  Hủy
                </Button>
                <Button type="submit" loading={submittingTrans}>
                  Xác nhận chuyển → {targetStage}
                </Button>
              </div>
            </form>
          </ModalDialog>
        )}
      </div>
    </Layout>
  )
}
