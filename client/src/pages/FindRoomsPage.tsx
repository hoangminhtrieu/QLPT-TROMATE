import { FormEvent, useEffect, useRef } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import Button from '../components/Button'
import EmptyState from '../components/EmptyState'
import { ChevronRightIcon, SearchIcon } from '../components/Icons'
import Layout from '../components/Layout'

const filters = [
  { key: 'q', label: 'Từ khóa', placeholder: 'Ví dụ: gần trường, có gác' },
  { key: 'region', label: 'Khu vực', placeholder: 'Nhập quận, phường hoặc thành phố' },
  { key: 'price', label: 'Giá thuê / tháng', options: ['Dưới 3 triệu', '3 - 5 triệu', '5 - 8 triệu', 'Trên 8 triệu'] },
  { key: 'area', label: 'Diện tích', options: ['Dưới 20 m²', '20 - 35 m²', '35 - 50 m²', 'Trên 50 m²'] },
  { key: 'type', label: 'Loại phòng', options: ['Phòng đơn', 'Studio', 'Căn hộ mini', 'Phòng ở ghép'] },
] as const

export default function FindRoomsPage() {
  const [params, setParams] = useSearchParams()
  const { key } = useLocation()
  const hero = useRef<HTMLDivElement>(null)
  const pageHeading = useRef<HTMLHeadingElement>(null)
  const resultHeading = useRef<HTMLHeadingElement>(null)
  const applied = filters.flatMap((filter) => {
    const value = params.get(filter.key)?.trim()
    if (!value || ('options' in filter && !filter.options.some((option) => option === value))) return []
    return [{ key: filter.key, label: filter.label, value: value.slice(0, 120) }]
  })

  useEffect(() => {
    pageHeading.current?.focus({ preventScroll: true })
    hero.current?.scrollIntoView?.({ block: 'start' })
  }, [])

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const next = new URLSearchParams()
    for (const filter of filters) {
      const value = String(form.get(filter.key) ?? '').trim()
      if (value) next.set(filter.key, value)
    }
    setParams(next)
    resultHeading.current?.focus()
  }

  function removeFilter(name: string) {
    setParams(new URLSearchParams(applied.filter((filter) => filter.key !== name).map(({ key, value }) => [key, value])))
    resultHeading.current?.focus()
  }

  return (
    <Layout showSidebar={false}>
      <div className="bg-[#FAF9F6] min-h-screen pb-16">
        <div ref={hero} className="scroll-mt-16 bg-[#0F2942] text-white">
          <div className="page-container relative isolate overflow-hidden py-9 sm:py-14">
            <div aria-hidden="true" className="absolute inset-y-0 right-0 -z-10 hidden w-[52%] bg-[url('/images/hero-residence.jpg')] bg-cover bg-center opacity-35 md:block" />
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0F2942] via-[#0F2942] to-transparent" />
            <nav aria-label="Vị trí trang" className="mb-5 flex items-center gap-2 text-sm text-slate-200">
              <Link to="/" className="hover:underline">Trang chủ</Link>
              <ChevronRightIcon aria-hidden="true" />
              <span aria-current="page">Tìm phòng</span>
            </nav>
            <h1 ref={pageHeading} tabIndex={-1} className="text-4xl font-bold outline-none sm:text-5xl">Tìm phòng trọ</h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
              Chọn khu vực, mức giá và diện tích phù hợp với nhu cầu của bạn.
            </p>
          </div>
        </div>

        <div className="page-container grid items-start gap-6 pt-7 md:grid-cols-[minmax(16rem,19rem)_minmax(0,1fr)]">
          <form key={key} onSubmit={applyFilters} aria-labelledby="room-filters-heading" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3 text-slate-900">
              <SearchIcon aria-hidden="true" className="h-5 w-5 text-teal-700" />
              <h2 id="room-filters-heading" className="text-lg font-semibold">Bộ lọc tìm phòng</h2>
            </div>
            {filters.map((filter) => {
              const current = applied.find((item) => item.key === filter.key)?.value ?? ''
              return (
                <div key={filter.key}>
                  <label htmlFor={`room-filter-${filter.key}`} className="label">{filter.label}</label>
                  {'options' in filter ? (
                    <select id={`room-filter-${filter.key}`} name={filter.key} defaultValue={current} className="input-field min-h-11 rounded-xl bg-slate-50">
                      <option value="">Tất cả</option>
                      {filter.options.map((option) => <option key={option}>{option}</option>)}
                    </select>
                  ) : (
                    <input id={`room-filter-${filter.key}`} name={filter.key} defaultValue={current} maxLength={120} placeholder={filter.placeholder} type={filter.key === 'q' ? 'search' : 'text'} className="input-field min-h-11 rounded-xl bg-slate-50" />
                  )}
                </div>
              )
            })}
            <div className="flex flex-wrap gap-2 pt-1">
              <Button type="submit" className="min-h-11 flex-1">Xem tiêu chí</Button>
              <Button type="button" variant="secondary" className="min-h-11" onClick={() => {
                setParams({})
                resultHeading.current?.focus()
              }}>Xóa bộ lọc</Button>
            </div>
          </form>

          <section aria-labelledby="room-result-heading" className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="room-result-heading" ref={resultHeading} tabIndex={-1} className="scroll-mt-20 text-xl text-slate-900 sm:text-2xl">Tin đăng công khai</h2>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">Đang phát triển</span>
            </div>
            <div aria-live="polite" className="mt-4 border-b border-slate-100 pb-4">
              <p className="text-sm text-slate-600">{applied.length ? 'Tiêu chí đã chọn' : 'Bạn chưa chọn tiêu chí.'}</p>
              {applied.length > 0 && (
                <ul aria-label="Tiêu chí đã chọn" className="mt-2 flex flex-wrap gap-2">
                  {applied.map(({ key: name, label, value }) => (
                    <li key={name} className="max-w-full">
                      <button type="button" onClick={() => removeFilter(name)} aria-label={`Bỏ tiêu chí ${label}: ${value}`} className="flex max-w-full items-center gap-2 rounded-full border border-teal-100 bg-teal-50 px-3 py-2 text-left text-sm text-teal-900 hover:border-teal-400">
                        <span className="min-w-0 break-words">{value}</span><span aria-hidden="true">×</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <EmptyState title="Tin đăng chưa khả dụng" description="TrọMate đang phát triển Marketplace. Bạn có thể xem và chia sẻ tiêu chí đã chọn ngay bây giờ." />
          </section>
        </div>
      </div>
    </Layout>
  )
}
