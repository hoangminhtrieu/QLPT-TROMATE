import { useCallback, useEffect, useState } from 'react'

export const MAX_COMPARE_ROOMS = 3
const STORAGE_KEY = 'tromate_truerent_compare_v1'
const CHANGE_EVENT = 'tromate:compare-change'
const LIMIT_EVENT = 'tromate:compare-limit'

export interface CompareSelectionItem {
  id: number
  title: string
  price: number | null
  area: number | null
  location: string
  coverUrl: string
}

function readStored(): CompareSelectionItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((x) => x && Number.isInteger(Number(x.id)) && Number(x.id) > 0)
      .slice(0, MAX_COMPARE_ROOMS)
      .map((x) => ({
        id: Number(x.id),
        title: String(x.title || `Phòng #${x.id}`),
        price: x.price !== null && x.price !== undefined ? Number(x.price) : null,
        area: x.area !== null && x.area !== undefined ? Number(x.area) : null,
        location: String(x.location || ''),
        coverUrl: String(x.coverUrl || '/images/hero-residence.jpg'),
      }))
  } catch {
    return []
  }
}

function writeStored(items: CompareSelectionItem[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_COMPARE_ROOMS)))
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT))
  } catch {
    // ignore storage errors
  }
}

export function toggleCompareSelection(item: CompareSelectionItem): {
  selected: boolean
  limitReached: boolean
  message?: string
} {
  const current = readStored()
  const exists = current.some((c) => c.id === item.id)
  if (exists) {
    writeStored(current.filter((c) => c.id !== item.id))
    return { selected: false, limitReached: false }
  }
  if (current.length >= MAX_COMPARE_ROOMS) {
    const message = `Chỉ được chọn tối đa ${MAX_COMPARE_ROOMS} phòng để so sánh chi phí TrueRent cùng lúc. Hãy bỏ bớt 1 phòng trước khi chọn phòng mới.`
    window.dispatchEvent(new CustomEvent(LIMIT_EVENT, { detail: message }))
    return { selected: false, limitReached: true, message }
  }
  writeStored([...current, item])
  return { selected: true, limitReached: false }
}

export function removeCompareSelection(postId: number) {
  const current = readStored()
  writeStored(current.filter((c) => c.id !== postId))
}

export function clearCompareSelections() {
  writeStored([])
}

export function useCompareRooms() {
  const [items, setItems] = useState<CompareSelectionItem[]>(() =>
    typeof window !== 'undefined' ? readStored() : []
  )
  const [limitNotice, setLimitNotice] = useState<string | null>(null)

  useEffect(() => {
    const onSync = () => setItems(readStored())
    const onLimit = (e: Event) => {
      const msg = (e as CustomEvent<string>).detail
      setLimitNotice(msg || `Tối đa ${MAX_COMPARE_ROOMS} phòng so sánh`)
    }
    window.addEventListener(CHANGE_EVENT, onSync)
    window.addEventListener('storage', onSync)
    window.addEventListener(LIMIT_EVENT, onLimit)
    return () => {
      window.removeEventListener(CHANGE_EVENT, onSync)
      window.removeEventListener('storage', onSync)
      window.removeEventListener(LIMIT_EVENT, onLimit)
    }
  }, [])

  const isSelected = useCallback((postId: number) => items.some((i) => i.id === postId), [items])

  return {
    items,
    isSelected,
    limitNotice,
    clearLimitNotice: () => setLimitNotice(null),
    toggle: toggleCompareSelection,
    remove: removeCompareSelection,
    clear: clearCompareSelections,
  }
}
