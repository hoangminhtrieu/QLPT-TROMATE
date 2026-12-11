export type HcmcZoneCode = 'CENTRAL' | 'EAST_THUDUC' | 'SOUTH' | 'NORTH_WEST' | 'SUBURBAN'

export interface HcmcAreaDefinition {
  code: string
  name: string
  shortLabel: string
  zone: HcmcZoneCode
  zoneLabel: string
  legacyNote: string
  wards2025: string[]
  highlights: string
  centerLat: number
  centerLng: number
  matchTokens: string[]
}

/**
 * Comprehensive Ho Chi Minh City area catalog:
 * Covers all legacy urban/suburban districts + TP Thủ Đức (Quận 2, Quận 9, Thủ Đức cũ)
 * alongside 2025–2026 administrative ward/commune names so seekers can search by either system.
 */
export const HCMC_AREAS: HcmcAreaDefinition[] = [
  {
    code: 'Q1',
    name: 'Quận 1',
    shortLabel: 'Quận 1',
    zone: 'CENTRAL',
    zoneLabel: 'Khu trung tâm',
    legacyNote: 'Quận 1',
    wards2025: ['Phường Sài Gòn', 'Phường Bến Thành', 'Phường Tân Định', 'Phường Cầu Ông Lãnh'],
    highlights: 'Trung tâm tài chính · Bến Thành · Tân Định',
    centerLat: 10.7757,
    centerLng: 106.7004,
    matchTokens: ['Quận 1,', 'Quận 1 ', '(Quận 1', 'Phường Sài Gòn', 'Phường Bến Thành', 'Phường Tân Định', 'Phường Cầu Ông Lãnh'],
  },
  {
    code: 'Q3',
    name: 'Quận 3',
    shortLabel: 'Quận 3',
    zone: 'CENTRAL',
    zoneLabel: 'Khu trung tâm',
    legacyNote: 'Quận 3',
    wards2025: ['Phường Xuân Hòa', 'Phường Bàn Cờ', 'Phường Nhiêu Lộc'],
    highlights: 'Hồ Con Rùa · ĐH Kinh tế · Ga Sài Gòn',
    centerLat: 10.7844,
    centerLng: 106.6844,
    matchTokens: ['Quận 3', 'Phường Xuân Hòa', 'Phường Bàn Cờ', 'Phường Nhiêu Lộc'],
  },
  {
    code: 'Q4',
    name: 'Quận 4',
    shortLabel: 'Quận 4',
    zone: 'CENTRAL',
    zoneLabel: 'Khu trung tâm',
    legacyNote: 'Quận 4',
    wards2025: ['Phường Vĩnh Hội', 'Phường Khánh Hội', 'Phường Xóm Chiếu'],
    highlights: 'Kết nối cầu Khánh Hội · ĐH Luật TP.HCM',
    centerLat: 10.7578,
    centerLng: 106.7013,
    matchTokens: ['Quận 4', 'Phường Vĩnh Hội', 'Phường Khánh Hội', 'Phường Xóm Chiếu'],
  },
  {
    code: 'Q5',
    name: 'Quận 5',
    shortLabel: 'Quận 5',
    zone: 'CENTRAL',
    zoneLabel: 'Khu trung tâm',
    legacyNote: 'Quận 5',
    wards2025: ['Phường Chợ Quán', 'Phường An Đông', 'Phường Chợ Lớn'],
    highlights: 'Cụm ĐH Y Dược · ĐH Sư Phạm · ĐH KHTN',
    centerLat: 10.7540,
    centerLng: 106.6634,
    matchTokens: ['Quận 5', 'Phường Chợ Quán', 'Phường An Đông', 'Phường Chợ Lớn'],
  },
  {
    code: 'Q10',
    name: 'Quận 10',
    shortLabel: 'Quận 10',
    zone: 'CENTRAL',
    zoneLabel: 'Khu trung tâm',
    legacyNote: 'Quận 10',
    wards2025: ['Phường Vườn Lài', 'Phường Diên Hồng', 'Phường Hòa Hưng'],
    highlights: 'ĐH Bách Khoa · ĐH Kinh tế · Vạn Hạnh Mall',
    centerLat: 10.7745,
    centerLng: 106.6679,
    matchTokens: ['Quận 10', 'Phường Vườn Lài', 'Phường Diên Hồng', 'Phường Hòa Hưng'],
  },
  {
    code: 'PHU_NHUAN',
    name: 'Phú Nhuận',
    shortLabel: 'Phú Nhuận',
    zone: 'CENTRAL',
    zoneLabel: 'Khu trung tâm',
    legacyNote: 'Quận Phú Nhuận',
    wards2025: ['Phường Đức Nhuận', 'Phường Cầu Kiệu', 'Phường Phú Nhuận'],
    highlights: 'Phan Xích Long · Trục Nguyễn Văn Trỗi',
    centerLat: 10.7992,
    centerLng: 106.6803,
    matchTokens: ['Phú Nhuận', 'Phường Đức Nhuận', 'Phường Cầu Kiệu'],
  },
  {
    code: 'BINH_THANH',
    name: 'Bình Thạnh',
    shortLabel: 'Bình Thạnh',
    zone: 'CENTRAL',
    zoneLabel: 'Khu trung tâm',
    legacyNote: 'Quận Bình Thạnh',
    wards2025: ['Phường Gia Định', 'Phường Bình Thạnh', 'Phường Thạnh Mỹ Tây', 'Phường Bình Quới'],
    highlights: 'HUTECH · Ngoại Thương · GTVT · Hàng Xanh',
    centerLat: 10.8106,
    centerLng: 106.7091,
    matchTokens: ['Bình Thạnh', 'Phường Gia Định', 'Phường Thạnh Mỹ Tây', 'Phường Bình Quới'],
  },
  {
    code: 'TP_THU_DUC',
    name: 'TP Thủ Đức',
    shortLabel: 'TP Thủ Đức',
    zone: 'EAST_THUDUC',
    zoneLabel: 'Khu Đông (TP Thủ Đức)',
    legacyNote: 'TP Thủ Đức (Quận 2, Quận 9, Thủ Đức cũ)',
    wards2025: [
      'Phường Thủ Đức',
      'Phường Hiệp Bình',
      'Phường An Khánh',
      'Phường Thảo Điền',
      'Phường Phước Long',
      'Phường Tăng Nhơn Phú',
      'Phường Linh Xuân',
      'Phường Long Bình',
    ],
    highlights: 'Làng ĐHQG · Khu Công nghệ cao · Thảo Điền · An Khánh',
    centerLat: 10.8494,
    centerLng: 106.7537,
    matchTokens: [
      'TP Thủ Đức',
      'TP. Thủ Đức',
      'Thủ Đức',
      'Quận 2',
      'Quận 9',
      'Phường Hiệp Bình',
      'Phường An Khánh',
      'Phường Thảo Điền',
      'Phường Phước Long',
      'Phường Tăng Nhơn Phú',
      'Phường Linh Xuân',
      'Phường Long Bình',
    ],
  },
  {
    code: 'Q7',
    name: 'Quận 7',
    shortLabel: 'Quận 7',
    zone: 'SOUTH',
    zoneLabel: 'Khu Nam',
    legacyNote: 'Quận 7',
    wards2025: ['Phường Tân Mỹ', 'Phường Tân Hưng', 'Phường Tân Thuận', 'Phường Phú Thuận'],
    highlights: 'Phú Mỹ Hưng · ĐH Tôn Đức Thắng · RMIT · Tài chính Marketing',
    centerLat: 10.7340,
    centerLng: 106.7218,
    matchTokens: ['Quận 7', 'Phường Tân Mỹ', 'Phường Tân Hưng', 'Phường Tân Thuận', 'Phường Phú Thuận'],
  },
  {
    code: 'Q8',
    name: 'Quận 8',
    shortLabel: 'Quận 8',
    zone: 'SOUTH',
    zoneLabel: 'Khu Nam',
    legacyNote: 'Quận 8',
    wards2025: ['Phường Chánh Hưng', 'Phường Bình Đông', 'Phường Phú Định'],
    highlights: 'ĐH Công nghệ Sài Gòn · Cầu Chữ Y · Phạm Thế Hiển',
    centerLat: 10.7241,
    centerLng: 106.6286,
    matchTokens: ['Quận 8', 'Phường Chánh Hưng', 'Phường Bình Đông', 'Phường Phú Định'],
  },
  {
    code: 'NHA_BE',
    name: 'Nhà Bè',
    shortLabel: 'Nhà Bè',
    zone: 'SOUTH',
    zoneLabel: 'Khu Nam',
    legacyNote: 'Huyện Nhà Bè',
    wards2025: ['Xã Nhà Bè', 'Xã Hiệp Phước'],
    highlights: 'Trục Nguyễn Hữu Thọ · Liền kề Quận 7 & RMIT',
    centerLat: 10.6953,
    centerLng: 106.7049,
    matchTokens: ['Nhà Bè', 'Xã Nhà Bè', 'Xã Hiệp Phước'],
  },
  {
    code: 'TAN_BINH',
    name: 'Tân Bình',
    shortLabel: 'Tân Bình',
    zone: 'NORTH_WEST',
    zoneLabel: 'Khu Bắc & Tây',
    legacyNote: 'Quận Tân Bình',
    wards2025: ['Phường Tân Sơn Hòa', 'Phường Tân Sơn Nhất', 'Phường Tân Hòa', 'Phường Bảy Hiền'],
    highlights: 'Sân bay Tân Sơn Nhất · Cộng Hòa · Etown',
    centerLat: 10.8015,
    centerLng: 106.6526,
    matchTokens: ['Tân Bình', 'Phường Tân Sơn Hòa', 'Phường Tân Sơn Nhất', 'Phường Tân Hòa', 'Phường Bảy Hiền'],
  },
  {
    code: 'TAN_PHU',
    name: 'Tân Phú',
    shortLabel: 'Tân Phú',
    zone: 'NORTH_WEST',
    zoneLabel: 'Khu Bắc & Tây',
    legacyNote: 'Quận Tân Phú',
    wards2025: ['Phường Tây Thạnh', 'Phường Tân Sơn Nhì', 'Phường Phú Thọ Hòa'],
    highlights: 'ĐH Công Thương · Aeon Tân Phú · KCN Tân Bình',
    centerLat: 10.7901,
    centerLng: 106.6282,
    matchTokens: ['Tân Phú', 'Phường Tây Thạnh', 'Phường Tân Sơn Nhì', 'Phường Phú Thọ Hòa'],
  },
  {
    code: 'GO_VAP',
    name: 'Gò Vấp',
    shortLabel: 'Gò Vấp',
    zone: 'NORTH_WEST',
    zoneLabel: 'Khu Bắc & Tây',
    legacyNote: 'Quận Gò Vấp',
    wards2025: ['Phường Hạnh Thông', 'Phường Gò Vấp', 'Phường Thông Tây Hội', 'Phường An Nhơn'],
    highlights: 'ĐH Công Nghiệp IUH · ĐH Văn Lang · Quang Trung',
    centerLat: 10.8387,
    centerLng: 106.6653,
    matchTokens: ['Gò Vấp', 'Phường Hạnh Thông', 'Phường Thông Tây Hội', 'Phường An Nhơn'],
  },
  {
    code: 'Q12',
    name: 'Quận 12',
    shortLabel: 'Quận 12',
    zone: 'NORTH_WEST',
    zoneLabel: 'Khu Bắc & Tây',
    legacyNote: 'Quận 12',
    wards2025: ['Phường Đông Hưng Thuận', 'Phường Tân Thới Hiệp', 'Phường Thới An'],
    highlights: 'Công viên Phần mềm Quang Trung · FPT Polytechnic',
    centerLat: 10.8672,
    centerLng: 106.6413,
    matchTokens: ['Quận 12', 'Phường Đông Hưng Thuận', 'Phường Tân Thới Hiệp', 'Phường Thới An'],
  },
  {
    code: 'Q6',
    name: 'Quận 6',
    shortLabel: 'Quận 6',
    zone: 'NORTH_WEST',
    zoneLabel: 'Khu Bắc & Tây',
    legacyNote: 'Quận 6',
    wards2025: ['Phường Bình Tiên', 'Phường Bình Tây', 'Phường Phú Lâm'],
    highlights: 'Phú Lâm · Hậu Giang · Kết nối Võ Văn Kiệt',
    centerLat: 10.7481,
    centerLng: 106.6352,
    matchTokens: ['Quận 6', 'Phường Bình Tiên', 'Phường Bình Tây', 'Phường Phú Lâm'],
  },
  {
    code: 'Q11',
    name: 'Quận 11',
    shortLabel: 'Quận 11',
    zone: 'NORTH_WEST',
    zoneLabel: 'Khu Bắc & Tây',
    legacyNote: 'Quận 11',
    wards2025: ['Phường Hòa Bình', 'Phường Phú Thọ', 'Phường Minh Phụng'],
    highlights: 'Phú Thọ · Lữ Gia · Gần ĐH Bách Khoa',
    centerLat: 10.7626,
    centerLng: 106.6501,
    matchTokens: ['Quận 11', 'Phường Hòa Bình', 'Phường Phú Thọ', 'Phường Minh Phụng'],
  },
  {
    code: 'BINH_TAN',
    name: 'Bình Tân',
    shortLabel: 'Bình Tân',
    zone: 'NORTH_WEST',
    zoneLabel: 'Khu Bắc & Tây',
    legacyNote: 'Quận Bình Tân',
    wards2025: ['Phường Bình Tân', 'Phường Bình Trị Đông', 'Phường An Lạc'],
    highlights: 'Tên Lửa · Aeon Bình Tân · KCN Tân Tạo',
    centerLat: 10.7653,
    centerLng: 106.6038,
    matchTokens: ['Bình Tân', 'Phường Bình Trị Đông', 'Phường An Lạc'],
  },
  {
    code: 'BINH_CHANH',
    name: 'Bình Chánh',
    shortLabel: 'Bình Chánh',
    zone: 'SUBURBAN',
    zoneLabel: 'Ngoại thành',
    legacyNote: 'Huyện Bình Chánh',
    wards2025: ['Xã Bình Chánh', 'Xã Vĩnh Lộc', 'Xã Tân Nhựt'],
    highlights: 'KDC Trung Sơn · Làng ĐH Khu Nam Nguyễn Văn Linh',
    centerLat: 10.6874,
    centerLng: 106.5939,
    matchTokens: ['Bình Chánh', 'Xã Bình Chánh', 'Xã Vĩnh Lộc', 'Xã Tân Nhựt', 'Trung Sơn'],
  },
  {
    code: 'HOC_MON',
    name: 'Hóc Môn',
    shortLabel: 'Hóc Môn',
    zone: 'SUBURBAN',
    zoneLabel: 'Ngoại thành',
    legacyNote: 'Huyện Hóc Môn',
    wards2025: ['Xã Hóc Môn', 'Xã Bà Điểm', 'Xã Xuân Thới Sơn'],
    highlights: 'Bà Điểm · Quốc lộ 22 · Gần ĐH Ngoại ngữ Tin học cơ sở Hóc Môn',
    centerLat: 10.8863,
    centerLng: 106.5923,
    matchTokens: ['Hóc Môn', 'Xã Hóc Môn', 'Xã Bà Điểm', 'Xã Xuân Thới Sơn'],
  },
  {
    code: 'CU_CHI',
    name: 'Củ Chi',
    shortLabel: 'Củ Chi',
    zone: 'SUBURBAN',
    zoneLabel: 'Ngoại thành',
    legacyNote: 'Huyện Củ Chi',
    wards2025: ['Xã Củ Chi', 'Xã Tân An Hội'],
    highlights: 'KCN Tây Bắc Củ Chi · Tân An Hội',
    centerLat: 10.9733,
    centerLng: 106.4933,
    matchTokens: ['Củ Chi', 'Xã Củ Chi', 'Xã Tân An Hội'],
  },
  {
    code: 'CAN_GIO',
    name: 'Cần Giờ',
    shortLabel: 'Cần Giờ',
    zone: 'SUBURBAN',
    zoneLabel: 'Ngoại thành',
    legacyNote: 'Huyện Cần Giờ',
    wards2025: ['Xã Cần Giờ', 'Xã Bình Khánh'],
    highlights: 'Bình Khánh · Khu đô thị biển & sinh thái Cần Giờ',
    centerLat: 10.4114,
    centerLng: 106.9547,
    matchTokens: ['Cần Giờ', 'Xã Cần Giờ', 'Xã Bình Khánh'],
  },
]

/**
 * Expands a region/district query into safe search substrings so both legacy HCMC districts
 * ("TP Thủ Đức", "Quận 2", "Quận 9", "Quận 7", "Quận 3 & Tân Bình") and 2025–2026 wards/communes match cleanly.
 */
export function resolveHcmcRegionTokens(rawInput: string): string[] {
  const cleaned = rawInput.trim()
  if (!cleaned) return []

  const lower = cleaned.toLowerCase()

  // Support compound label like "Quận 3 & Tân Bình"
  if (cleaned.includes('&')) {
    const parts = cleaned
      .split('&')
      .map((s) => s.trim())
      .filter(Boolean)
    const tokens = new Set<string>()
    for (const part of parts) {
      for (const t of resolveHcmcRegionTokens(part)) tokens.add(t)
    }
    return Array.from(tokens)
  }

  // Exact district / TP Thủ Đức lookup
  if (lower === 'tp thủ đức' || lower === 'tp. thủ đức' || lower === 'thủ đức' || lower === 'thành phố thủ đức') {
    const td = HCMC_AREAS.find((a) => a.code === 'TP_THU_DUC')!
    return td.matchTokens
  }

  for (const area of HCMC_AREAS) {
    if (
      area.name.toLowerCase() === lower ||
      area.shortLabel.toLowerCase() === lower ||
      area.legacyNote.toLowerCase() === lower
    ) {
      // Notice: For Quận 1, avoid matching Quận 10 / 11 / 12!
      if (area.code === 'Q1') {
        return ['Quận 1,', 'Quận 1)', 'Quận 1 cũ', 'Phường Sài Gòn', 'Phường Bến Thành', 'Phường Tân Định', 'Phường Cầu Ông Lãnh']
      }
      return [area.name, ...area.wards2025]
    }
  }

  // Guard "Quận 1" free-text input from accidentally matching Quận 10/11/12 when exact
  if (lower === 'quận 1' || lower === 'q1' || lower === 'q.1') {
    return ['Quận 1,', 'Quận 1)', 'Quận 1 cũ', 'Phường Sài Gòn', 'Phường Bến Thành', 'Phường Tân Định', 'Phường Cầu Ông Lãnh']
  }

  return [cleaned]
}

/**
 * Detects which HCMC area a listing address belongs to (used for live district counts & breadcrumbs).
 */
export function detectHcmcAreaFromLocation(locationText: string): HcmcAreaDefinition | null {
  const text = (locationText || '').toLowerCase()
  if (!text) return null

  // Check multi-digit districts (Quận 10, 11, 12) BEFORE Quận 1!
  const ordered = [
    ...HCMC_AREAS.filter((a) => ['Q10', 'Q11', 'Q12', 'TP_THU_DUC'].includes(a.code)),
    ...HCMC_AREAS.filter((a) => !['Q10', 'Q11', 'Q12', 'TP_THU_DUC'].includes(a.code)),
  ]

  for (const area of ordered) {
    for (const token of area.matchTokens) {
      if (text.includes(token.toLowerCase())) {
        return area
      }
    }
    if (area.code !== 'Q1' && text.includes(area.name.toLowerCase())) {
      return area
    }
  }
  return null
}
