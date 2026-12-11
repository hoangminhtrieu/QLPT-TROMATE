import { Prisma, PrismaClient } from '@prisma/client'
import { DEMO_EMAIL_DOMAIN } from '../utils/demoMode.js'
import { HCMC_AREAS, HcmcAreaDefinition } from '../utils/hcmcAreas.js'

const DEMO_PASSWORD_PLACEHOLDER = '$2b$10$DemoAccountLockedNoLoginAllowedTroMateSampleOnly00000'

interface AreaSeedAllocation {
  areaCode: string
  count: number
  subAreas: Array<{
    ward2025: string
    legacyTag: string
    nearbySpot: string
    latOffset: number
    lngOffset: number
  }>
}

/**
 * Exact 300-room allocation across all 22 HCMC areas (16 legacy urban districts + TP Thủ Đức [Q2/Q9/Thủ Đức cũ] + 5 suburban districts).
 * Sum of counts = 24 + 18 + 18 + 16 + 16 + 15 + 15 + 14 + 14 + 14 + 14 + 13 + 13 + 12 + 12 + 11 + 11 + 11 + 11 + 10 + 9 + 9 = 300.
 */
export const HCMC_DEMO_ALLOCATIONS: AreaSeedAllocation[] = [
  {
    areaCode: 'TP_THU_DUC',
    count: 24,
    subAreas: [
      { ward2025: 'Phường Thảo Điền', legacyTag: 'Quận 2 cũ - TP Thủ Đức', nearbySpot: 'khu Thảo Điền & tuyến Metro số 1', latOffset: -0.045, lngOffset: -0.021 },
      { ward2025: 'Phường An Khánh', legacyTag: 'Quận 2 cũ - TP Thủ Đức', nearbySpot: 'khu đô thị mới Thủ Thiêm & cầu Sài Gòn', latOffset: -0.058, lngOffset: -0.027 },
      { ward2025: 'Phường Phước Long', legacyTag: 'Quận 9 cũ - TP Thủ Đức', nearbySpot: 'ngã tư Bình Thái & Xa lộ Hà Nội', latOffset: -0.018, lngOffset: 0.014 },
      { ward2025: 'Phường Tăng Nhơn Phú', legacyTag: 'Quận 9 cũ - TP Thủ Đức', nearbySpot: 'Khu Công nghệ cao TP.HCM & ĐH Sư phạm Kỹ thuật', latOffset: -0.002, lngOffset: 0.032 },
      { ward2025: 'Phường Hiệp Bình', legacyTag: 'Thủ Đức cũ - TP Thủ Đức', nearbySpot: 'trục Phạm Văn Đồng & Gigamall', latOffset: -0.008, lngOffset: -0.031 },
      { ward2025: 'Phường Linh Xuân', legacyTag: 'Thủ Đức cũ - TP Thủ Đức', nearbySpot: 'Làng Đại học Quốc gia TP.HCM', latOffset: 0.026, lngOffset: 0.018 },
    ],
  },
  {
    areaCode: 'Q7',
    count: 18,
    subAreas: [
      { ward2025: 'Phường Tân Hưng', legacyTag: 'Quận 7', nearbySpot: 'ĐH Tôn Đức Thắng & Lotte Mart Quận 7', latOffset: 0.008, lngOffset: -0.018 },
      { ward2025: 'Phường Tân Mỹ', legacyTag: 'Quận 7', nearbySpot: 'khu đô thị Phú Mỹ Hưng & Crescent Mall', latOffset: -0.006, lngOffset: 0.003 },
      { ward2025: 'Phường Tân Thuận', legacyTag: 'Quận 7', nearbySpot: 'Khu chế xuất Tân Thuận & ĐH Tài chính - Marketing', latOffset: 0.015, lngOffset: 0.011 },
    ],
  },
  {
    areaCode: 'BINH_THANH',
    count: 18,
    subAreas: [
      { ward2025: 'Phường Thạnh Mỹ Tây', legacyTag: 'Quận Bình Thạnh', nearbySpot: 'ĐH HUTECH, ĐH Ngoại Thương & ngã tư Hàng Xanh', latOffset: -0.009, lngOffset: 0.006 },
      { ward2025: 'Phường Gia Định', legacyTag: 'Quận Bình Thạnh', nearbySpot: 'chợ Bà Chiểu & trục Phan Đăng Lưu', latOffset: -0.005, lngOffset: -0.012 },
      { ward2025: 'Phường Bình Quới', legacyTag: 'Quận Bình Thạnh', nearbySpot: 'ĐH Giao thông Vận tải & bán đảo Thanh Đa', latOffset: 0.009, lngOffset: 0.014 },
    ],
  },
  {
    areaCode: 'GO_VAP',
    count: 16,
    subAreas: [
      { ward2025: 'Phường Hạnh Thông', legacyTag: 'Quận Gò Vấp', nearbySpot: 'ĐH Công nghiệp TP.HCM (IUH) & công viên Gia Định', latOffset: -0.014, lngOffset: 0.012 },
      { ward2025: 'Phường Thông Tây Hội', legacyTag: 'Quận Gò Vấp', nearbySpot: 'trục Quang Trung & Lotte Mart Gò Vấp', latOffset: 0.002, lngOffset: -0.003 },
      { ward2025: 'Phường An Nhơn', legacyTag: 'Quận Gò Vấp', nearbySpot: 'ĐH Văn Lang cơ sở 3 & Dương Quảng Hàm', latOffset: -0.007, lngOffset: 0.019 },
    ],
  },
  {
    areaCode: 'TAN_BINH',
    count: 16,
    subAreas: [
      { ward2025: 'Phường Tân Sơn Hòa', legacyTag: 'Quận Tân Bình', nearbySpot: 'công viên Hoàng Văn Thụ & sân bay Tân Sơn Nhất', latOffset: 0.004, lngOffset: 0.011 },
      { ward2025: 'Phường Tân Hòa', legacyTag: 'Quận Tân Bình', nearbySpot: 'tòa nhà văn phòng Etown Cộng Hòa', latOffset: 0.001, lngOffset: -0.011 },
      { ward2025: 'Phường Bảy Hiền', legacyTag: 'Quận Tân Bình', nearbySpot: 'ngã tư Bảy Hiền & bệnh viện Thống Nhất', latOffset: -0.011, lngOffset: 0.001 },
    ],
  },
  {
    areaCode: 'Q10',
    count: 15,
    subAreas: [
      { ward2025: 'Phường Diên Hồng', legacyTag: 'Quận 10', nearbySpot: 'ĐH Bách Khoa TP.HCM & Lý Thường Kiệt', latOffset: -0.003, lngOffset: -0.009 },
      { ward2025: 'Phường Hòa Hưng', legacyTag: 'Quận 10', nearbySpot: 'Vạn Hạnh Mall & ĐH Y khoa Phạm Ngọc Thạch', latOffset: 0.004, lngOffset: 0.003 },
      { ward2025: 'Phường Vườn Lài', legacyTag: 'Quận 10', nearbySpot: 'ĐH Kinh tế TP.HCM cơ sở B & Nguyễn Tri Phương', latOffset: -0.008, lngOffset: 0.005 },
    ],
  },
  {
    areaCode: 'Q1',
    count: 15,
    subAreas: [
      { ward2025: 'Phường Tân Định', legacyTag: 'Quận 1', nearbySpot: 'chợ Tân Định & công viên Lê Văn Tám', latOffset: 0.014, lngOffset: -0.008 },
      { ward2025: 'Phường Bến Thành', legacyTag: 'Quận 1', nearbySpot: 'khu văn phòng trung tâm & công viên 23/9', latOffset: -0.004, lngOffset: -0.005 },
      { ward2025: 'Phường Cầu Ông Lãnh', legacyTag: 'Quận 1', nearbySpot: 'trục Trần Hưng Đạo & đại lộ Võ Văn Kiệt', latOffset: -0.012, lngOffset: -0.007 },
    ],
  },
  {
    areaCode: 'Q3',
    count: 14,
    subAreas: [
      { ward2025: 'Phường Xuân Hòa', legacyTag: 'Quận 3', nearbySpot: 'Hồ Con Rùa & ĐH Kiến trúc TP.HCM', latOffset: -0.002, lngOffset: 0.007 },
      { ward2025: 'Phường Nhiêu Lộc', legacyTag: 'Quận 3', nearbySpot: 'kênh Nhiêu Lộc & ga Sài Gòn', latOffset: 0.005, lngOffset: -0.006 },
    ],
  },
  {
    areaCode: 'PHU_NHUAN',
    count: 14,
    subAreas: [
      { ward2025: 'Phường Cầu Kiệu', legacyTag: 'Quận Phú Nhuận', nearbySpot: 'khu ẩm thực Phan Xích Long', latOffset: -0.003, lngOffset: 0.006 },
      { ward2025: 'Phường Đức Nhuận', legacyTag: 'Quận Phú Nhuận', nearbySpot: 'trục văn phòng Nguyễn Văn Trỗi & Hoàng Văn Thụ', latOffset: 0.004, lngOffset: -0.005 },
    ],
  },
  {
    areaCode: 'TAN_PHU',
    count: 14,
    subAreas: [
      { ward2025: 'Phường Tây Thạnh', legacyTag: 'Quận Tân Phú', nearbySpot: 'ĐH Công Thương TP.HCM & Aeon Mall Tân Phú', latOffset: 0.015, lngOffset: -0.006 },
      { ward2025: 'Phường Tân Sơn Nhì', legacyTag: 'Quận Tân Phú', nearbySpot: 'trục Trường Chinh - Âu Cơ', latOffset: 0.004, lngOffset: 0.005 },
    ],
  },
  {
    areaCode: 'Q12',
    count: 14,
    subAreas: [
      { ward2025: 'Phường Đông Hưng Thuận', legacyTag: 'Quận 12', nearbySpot: 'Công viên Phần mềm Quang Trung & FPT Polytechnic', latOffset: -0.013, lngOffset: -0.012 },
      { ward2025: 'Phường Tân Thới Hiệp', legacyTag: 'Quận 12', nearbySpot: 'ĐH Nguyễn Tất Thành cơ sở Quận 12', latOffset: -0.004, lngOffset: 0.009 },
    ],
  },
  {
    areaCode: 'BINH_TAN',
    count: 13,
    subAreas: [
      { ward2025: 'Phường Bình Trị Đông', legacyTag: 'Quận Bình Tân', nearbySpot: 'khu Tên Lửa & Aeon Mall Bình Tân', latOffset: -0.014, lngOffset: 0.009 },
      { ward2025: 'Phường An Lạc', legacyTag: 'Quận Bình Tân', nearbySpot: 'đại lộ Võ Văn Kiệt & Bến xe Miền Tây', latOffset: -0.026, lngOffset: 0.013 },
    ],
  },
  {
    areaCode: 'Q8',
    count: 13,
    subAreas: [
      { ward2025: 'Phường Chánh Hưng', legacyTag: 'Quận 8', nearbySpot: 'ĐH Công nghệ Sài Gòn (STU) & cầu Nguyễn Tri Phương', latOffset: 0.013, lngOffset: 0.039 },
      { ward2025: 'Phường Phú Định', legacyTag: 'Quận 8', nearbySpot: 'bến Phú Định & đại lộ Võ Văn Kiệt', latOffset: -0.004, lngOffset: -0.007 },
    ],
  },
  {
    areaCode: 'Q5',
    count: 12,
    subAreas: [
      { ward2025: 'Phường Chợ Quán', legacyTag: 'Quận 5', nearbySpot: 'ĐH Khoa học Tự nhiên & ĐH Sư phạm TP.HCM', latOffset: 0.006, lngOffset: 0.018 },
      { ward2025: 'Phường An Đông', legacyTag: 'Quận 5', nearbySpot: 'ĐH Y Dược TP.HCM & Hùng Vương Plaza', latOffset: 0.002, lngOffset: -0.004 },
    ],
  },
  {
    areaCode: 'Q4',
    count: 12,
    subAreas: [
      { ward2025: 'Phường Khánh Hội', legacyTag: 'Quận 4', nearbySpot: 'ĐH Luật TP.HCM & cầu Khánh Hội', latOffset: 0.005, lngOffset: 0.003 },
      { ward2025: 'Phường Vĩnh Hội', legacyTag: 'Quận 4', nearbySpot: 'trục Bến Vân Đồn kết nối Quận 1', latOffset: 0.003, lngOffset: -0.006 },
    ],
  },
  {
    areaCode: 'Q6',
    count: 11,
    subAreas: [
      { ward2025: 'Phường Phú Lâm', legacyTag: 'Quận 6', nearbySpot: 'vòng xoay Phú Lâm & công viên Phú Lâm', latOffset: 0.003, lngOffset: -0.006 },
      { ward2025: 'Phường Bình Tiên', legacyTag: 'Quận 6', nearbySpot: 'trục Hậu Giang & đại lộ Võ Văn Kiệt', latOffset: -0.004, lngOffset: 0.008 },
    ],
  },
  {
    areaCode: 'Q11',
    count: 11,
    subAreas: [
      { ward2025: 'Phường Phú Thọ', legacyTag: 'Quận 11', nearbySpot: 'nhà thi đấu Phú Thọ & Lữ Gia (sát ĐH Bách Khoa)', latOffset: 0.007, lngOffset: 0.006 },
      { ward2025: 'Phường Hòa Bình', legacyTag: 'Quận 11', nearbySpot: 'công viên văn hóa Đầm Sen', latOffset: 0.003, lngOffset: -0.008 },
    ],
  },
  {
    areaCode: 'NHA_BE',
    count: 11,
    subAreas: [
      { ward2025: 'Xã Nhà Bè', legacyTag: 'Huyện Nhà Bè', nearbySpot: 'trục Nguyễn Hữu Thọ nối liền Quận 7 & ĐH RMIT', latOffset: 0.015, lngOffset: -0.003 },
      { ward2025: 'Xã Hiệp Phước', legacyTag: 'Huyện Nhà Bè', nearbySpot: 'khu đô thị cảng Hiệp Phước', latOffset: -0.019, lngOffset: 0.021 },
    ],
  },
  {
    areaCode: 'BINH_CHANH',
    count: 11,
    subAreas: [
      { ward2025: 'Xã Bình Chánh', legacyTag: 'Huyện Bình Chánh', nearbySpot: 'Làng Đại học Khu Nam Nguyễn Văn Linh (ĐH Văn Hiến, Kinh tế)', latOffset: 0.026, lngOffset: 0.048 },
      { ward2025: 'Xã Vĩnh Lộc', legacyTag: 'Huyện Bình Chánh', nearbySpot: 'khu dân cư Vĩnh Lộc & KCN Vĩnh Lộc', latOffset: 0.098, lngOffset: -0.012 },
    ],
  },
  {
    areaCode: 'HOC_MON',
    count: 10,
    subAreas: [
      { ward2025: 'Xã Bà Điểm', legacyTag: 'Huyện Hóc Môn', nearbySpot: 'ngã tư An Sương & Quốc lộ 22', latOffset: -0.032, lngOffset: 0.019 },
      { ward2025: 'Xã Hóc Môn', legacyTag: 'Huyện Hóc Môn', nearbySpot: 'ĐH Ngoại ngữ - Tin học (HUFLIT) cơ sở Hóc Môn', latOffset: 0.006, lngOffset: -0.004 },
    ],
  },
  {
    areaCode: 'CU_CHI',
    count: 9,
    subAreas: [
      { ward2025: 'Xã Tân An Hội', legacyTag: 'Huyện Củ Chi', nearbySpot: 'trung tâm thị trấn Củ Chi & KCN Tây Bắc', latOffset: -0.006, lngOffset: 0.008 },
      { ward2025: 'Xã Củ Chi', legacyTag: 'Huyện Củ Chi', nearbySpot: 'trục Tỉnh lộ 8 & khu lưu trú công nhân kỹ thuật', latOffset: 0.008, lngOffset: -0.006 },
    ],
  },
  {
    areaCode: 'CAN_GIO',
    count: 9,
    subAreas: [
      { ward2025: 'Xã Bình Khánh', legacyTag: 'Huyện Cần Giờ', nearbySpot: 'bến phà Bình Khánh kết nối Nhà Bè', latOffset: 0.245, lngOffset: -0.175 },
      { ward2025: 'Xã Cần Giờ', legacyTag: 'Huyện Cần Giờ', nearbySpot: 'khu dân cư ven biển Cần Thạnh', latOffset: -0.008, lngOffset: 0.007 },
    ],
  },
]

interface RoomArchetype {
  key: string
  roomType: string
  titlePrefix: string
  minPrice: number
  maxPrice: number
  minArea: number
  maxArea: number
  capacity: number
  amenities: string[]
  photos: string[]
  descTemplate: (spot: string, areaM2: number) => string
}

const ROOM_ARCHETYPES: RoomArchetype[] = [
  {
    key: 'BUDGET',
    roomType: 'Phòng đơn',
    titlePrefix: '[DEMO] Phòng trọ giá rẻ sạch thoáng',
    minPrice: 1_000_000,
    maxPrice: 2_100_000,
    minArea: 13,
    maxArea: 18,
    capacity: 2,
    amenities: ['Wi-Fi', 'Chỗ để xe', 'WC riêng', 'Giờ giấc tự do'],
    photos: ['/images/room-student.jpg', '/images/hero-residence.jpg', '/images/district-hcm.jpg'],
    descTemplate: (spot, areaM2) =>
      `Dữ liệu mẫu minh họa [DEMO] trên TrọMate. Phòng trọ tiết kiệm diện tích ${areaM2}m² khu vực gần ${spot}, có lối đi riêng, đồng hồ điện nước tách biệt từng phòng và khu để xe có camera an ninh.`,
  },
  {
    key: 'STUDENT',
    roomType: 'Phòng sinh viên',
    titlePrefix: '[DEMO] Phòng sinh viên gần trường đại học',
    minPrice: 1_800_000,
    maxPrice: 3_000_000,
    minArea: 16,
    maxArea: 22,
    capacity: 2,
    amenities: ['Wi-Fi', 'Chỗ để xe', 'Bàn học', 'Cửa sổ thoáng', 'Giờ giấc tự do'],
    photos: ['/images/room-student.jpg', '/images/room-loft.jpg', '/images/hero-residence.jpg'],
    descTemplate: (spot, areaM2) =>
      `Dữ liệu mẫu minh họa [DEMO] trên TrọMate. Phòng sinh viên ${areaM2}m² thuận tiện di chuyển tới ${spot}, trang bị sẵn bàn học, tủ đồ cá nhân, cửa sổ đón gió tự nhiên và chốt chỉ số điện nước minh bạch hàng tháng.`,
  },
  {
    key: 'SHARED',
    roomType: 'Phòng ở ghép',
    titlePrefix: '[DEMO] Phòng ở ghép giường tầng tiện nghi',
    minPrice: 1_200_000,
    maxPrice: 2_500_000,
    minArea: 20,
    maxArea: 28,
    capacity: 4,
    amenities: ['Máy lạnh', 'Wi-Fi', 'Chỗ để xe', 'Tủ khóa riêng', 'Máy giặt chung'],
    photos: ['/images/room-shared.jpg', '/images/room-student.jpg', '/images/hero-proptech.jpg'],
    descTemplate: (spot, areaM2) =>
      `Dữ liệu mẫu minh họa [DEMO] trên TrọMate. Không gian ở ghép hiện đại ${areaM2}m² gần ${spot}, mỗi người có giường, đèn đọc sách và tủ khóa riêng, điều hòa inverter và khu sinh hoạt chung sạch sẽ.`,
  },
  {
    key: 'LOFT',
    roomType: 'Phòng có gác',
    titlePrefix: '[DEMO] Phòng trọ có gác lửng kệ bếp riêng',
    minPrice: 2_600_000,
    maxPrice: 4_300_000,
    minArea: 19,
    maxArea: 26,
    capacity: 3,
    amenities: ['Máy lạnh', 'Wi-Fi', 'Chỗ để xe', 'Gác lửng', 'Kệ bếp riêng', 'Khóa vân tay'],
    photos: ['/images/room-loft.jpg', '/images/room-student.jpg', '/images/hero-residence.jpg', '/images/district-hcm.jpg'],
    descTemplate: (spot, areaM2) =>
      `Dữ liệu mẫu minh họa [DEMO] trên TrọMate. Phòng có gác lửng trần cao thoáng ${areaM2}m² gần ${spot}, bố trí kệ bếp nấu ăn riêng dưới gác, lan can chắc chắn, ra vào cổng khóa vân tay 24/7.`,
  },
  {
    key: 'STUDIO',
    roomType: 'Studio',
    titlePrefix: '[DEMO] Phòng Studio ban công thoáng sáng',
    minPrice: 4_400_000,
    maxPrice: 7_200_000,
    minArea: 25,
    maxArea: 35,
    capacity: 2,
    amenities: ['Máy lạnh', 'Wi-Fi', 'Ban công', 'Chỗ để xe', 'Nội thất cơ bản', 'Thang máy'],
    photos: ['/images/room-studio.jpg', '/images/cat-mini-apt.jpg', '/images/hero-proptech.jpg', '/images/district-hcm.jpg'],
    descTemplate: (spot, areaM2) =>
      `Dữ liệu mẫu minh họa [DEMO] trên TrọMate. Studio khép kín ${areaM2}m² có cửa kính ra ban công đón nắng tự nhiên gần ${spot}, trang bị máy lạnh, giường nệm, bàn làm việc và thang máy thẻ từ.`,
  },
  {
    key: 'FURNISHED',
    roomType: 'Studio',
    titlePrefix: '[DEMO] Phòng đầy đủ nội thất xách vali vào ở',
    minPrice: 5_200_000,
    maxPrice: 8_600_000,
    minArea: 28,
    maxArea: 38,
    capacity: 2,
    amenities: ['Máy lạnh', 'Wi-Fi', 'Ban công', 'Chỗ để xe', 'Tủ lạnh', 'Máy nước nóng', 'Thang máy'],
    photos: ['/images/room-studio.jpg', '/images/cat-mini-apt.jpg', '/images/room-loft.jpg', '/images/hero-proptech.jpg'],
    descTemplate: (spot, areaM2) =>
      `Dữ liệu mẫu minh họa [DEMO] trên TrọMate. Phòng full nội thất ${areaM2}m² gần ${spot}: sẵn giường nệm, tủ quần áo, tủ lạnh, máy lạnh, máy nước nóng và bếp từ; biểu phí dịch vụ công khai trên TrueRent.`,
  },
  {
    key: 'OFFICE_UNI',
    roomType: 'Phòng đơn',
    titlePrefix: '[DEMO] Phòng tiện nghi gần trục văn phòng & đại học',
    minPrice: 3_200_000,
    maxPrice: 5_800_000,
    minArea: 21,
    maxArea: 30,
    capacity: 2,
    amenities: ['Máy lạnh', 'Wi-Fi', 'Chỗ để xe', 'Khóa vân tay', 'Máy giặt chung'],
    photos: ['/images/hero-residence.jpg', '/images/room-studio.jpg', '/images/room-loft.jpg'],
    descTemplate: (spot, areaM2) =>
      `Dữ liệu mẫu minh họa [DEMO] trên TrọMate. Phòng riêng yên tĩnh ${areaM2}m² cho nhân viên văn phòng và sinh viên khu vực ${spot}, hẻm xe hơi thông thoáng, điện nước tính đúng đơn giá niêm yết của khu nhà.`,
  },
  {
    key: 'MINI_APT',
    roomType: 'Căn hộ mini',
    titlePrefix: '[DEMO] Căn hộ mini 1 phòng ngủ tách bếp',
    minPrice: 6_800_000,
    maxPrice: 12_000_000,
    minArea: 35,
    maxArea: 52,
    capacity: 3,
    amenities: ['Máy lạnh', 'Wi-Fi', 'Ban công', 'Chỗ để xe', 'Tủ lạnh', 'Máy giặt riêng', 'Thang máy'],
    photos: ['/images/cat-mini-apt.jpg', '/images/room-studio.jpg', '/images/hero-proptech.jpg', '/images/district-hcm.jpg'],
    descTemplate: (spot, areaM2) =>
      `Dữ liệu mẫu minh họa [DEMO] trên TrọMate. Căn hộ mini cao cấp ${areaM2}m² tách biệt khu tiếp khách, bếp và góc nghỉ ngơi gần ${spot}, ban công rộng đón gió, phù hợp chuyên gia hoặc gia đình trẻ.`,
  },
]

const DEMO_LANDLORDS = [
  { email: `demo-landlord-01${DEMO_EMAIL_DOMAIN}`, fullName: 'Chủ nhà Minh Họa Khu Trung Tâm [DEMO]' },
  { email: `demo-landlord-02${DEMO_EMAIL_DOMAIN}`, fullName: 'Chủ nhà Minh Họa Khu Đông Thủ Đức [DEMO]' },
  { email: `demo-landlord-03${DEMO_EMAIL_DOMAIN}`, fullName: 'Chủ nhà Minh Họa Khu Nam Sài Gòn [DEMO]' },
  { email: `demo-landlord-04${DEMO_EMAIL_DOMAIN}`, fullName: 'Chủ nhà Minh Họa Bình Thạnh - Phú Nhuận [DEMO]' },
  { email: `demo-landlord-05${DEMO_EMAIL_DOMAIN}`, fullName: 'Chủ nhà Minh Họa Tân Bình - Gò Vấp [DEMO]' },
  { email: `demo-landlord-06${DEMO_EMAIL_DOMAIN}`, fullName: 'Chủ nhà Minh Họa Khu Tây & Ngoại Thành [DEMO]' },
]

function areaPriceMultiplier(zone: HcmcAreaDefinition['zone']): number {
  switch (zone) {
    case 'CENTRAL':
      return 1.08
    case 'EAST_THUDUC':
      return 1.0
    case 'SOUTH':
      return 0.98
    case 'NORTH_WEST':
      return 0.92
    case 'SUBURBAN':
      return 0.82
  }
}

function clampRound100k(val: number): number {
  const clamped = Math.max(1_000_000, Math.min(12_000_000, val))
  return Math.round(clamped / 100_000) * 100_000
}

export interface DemoSeedSummary {
  totalDemoUsers: number
  totalDemoHouses: number
  totalDemoRooms: number
  totalDemoPosts: number
  byArea: Record<string, number>
  byPriceTier: {
    under3M: number
    from3Mto5M: number
    from5Mto8M: number
    above8M: number
  }
}

/**
 * Safely deletes ONLY [DEMO] / @demo.tromate.local sample records.
 * Never touches real users, real houses, contracts, invoices, or payments.
 */
export async function cleanHcmcDemoData(prismaClient?: PrismaClient) {
  const prisma = prismaClient ?? new PrismaClient()
  const shouldDisconnect = !prismaClient

  try {
    const demoPosts = await prisma.post.findMany({
      where: {
        OR: [{ isDemo: true }, { author: { email: { endsWith: DEMO_EMAIL_DOMAIN } } }],
      },
      select: { id: true },
    })
    const demoPostIds = demoPosts.map((p) => p.id)

    if (demoPostIds.length > 0) {
      const demoConvs = await prisma.conversation.findMany({
        where: { postId: { in: demoPostIds } },
        select: { id: true },
      })
      const convIds = demoConvs.map((c) => c.id)
      if (convIds.length > 0) {
        await prisma.chatReport.deleteMany({ where: { conversationId: { in: convIds } } })
        await prisma.message.deleteMany({ where: { conversationId: { in: convIds } } })
        await prisma.conversation.deleteMany({ where: { id: { in: convIds } } })
      }

      await prisma.listingRoomLink.deleteMany({ where: { postId: { in: demoPostIds } } })
      await prisma.postPhoto.deleteMany({ where: { postId: { in: demoPostIds } } })
      await prisma.postLike.deleteMany({ where: { postId: { in: demoPostIds } } })
      await prisma.savedPost.deleteMany({ where: { postId: { in: demoPostIds } } })
      await prisma.comment.deleteMany({ where: { postId: { in: demoPostIds } } })
      await prisma.postReport.deleteMany({ where: { postId: { in: demoPostIds } } })
      await prisma.referralLead.deleteMany({ where: { postId: { in: demoPostIds } } })
      await prisma.post.deleteMany({ where: { id: { in: demoPostIds } } })
    }

    const demoHouses = await prisma.house.findMany({
      where: {
        isDemo: true,
        rooms: { none: { contracts: { some: {} } } },
      },
      select: { id: true },
    })
    const demoHouseIds = demoHouses.map((h) => h.id)

    if (demoHouseIds.length > 0) {
      await prisma.serviceFee.deleteMany({ where: { houseId: { in: demoHouseIds } } })
      await prisma.utilityRate.deleteMany({ where: { houseId: { in: demoHouseIds } } })
      await prisma.utilityMeter.deleteMany({ where: { houseId: { in: demoHouseIds } } })
      await prisma.roomPhoto.deleteMany({ where: { room: { houseId: { in: demoHouseIds } } } })
      await prisma.room.deleteMany({ where: { houseId: { in: demoHouseIds } } })
      await prisma.house.deleteMany({ where: { id: { in: demoHouseIds } } })
    }

    const deletedUsers = await prisma.user.deleteMany({
      where: {
        email: { endsWith: DEMO_EMAIL_DOMAIN },
        posts: { none: {} },
      },
    })

    return {
      deletedPosts: demoPostIds.length,
      deletedHouses: demoHouseIds.length,
      deletedUsers: deletedUsers.count,
    }
  } finally {
    if (shouldDisconnect) await prisma.$disconnect()
  }
}

/**
 * Idempotent HCMC 300-room & 300-post DEMO seed.
 * - Re-running produces exact 300 demo rooms & 300 demo posts with zero duplicates.
 * - Creates zero contracts, zero invoices, zero payments, zero real phone numbers, and zero admin verifications.
 */
export async function seedHcmcDemoData(prismaClient?: PrismaClient): Promise<DemoSeedSummary> {
  const prisma = prismaClient ?? new PrismaClient()
  const shouldDisconnect = !prismaClient

  try {
    // Idempotency: if a previous demo dataset exists, replace ONLY demo records cleanly in place
    const existingDemoPostCount = await prisma.post.count({ where: { isDemo: true } })
    const existingDemoHouseCount = await prisma.house.count({ where: { isDemo: true } })

    if (existingDemoPostCount === 300 && existingDemoHouseCount > 0) {
      return getHcmcDemoStatus(prisma)
    }

    if (existingDemoPostCount > 0 || existingDemoHouseCount > 0) {
      await cleanHcmcDemoData(prisma)
    }

    // 1. Upsert dedicated sandbox demo landlords (phone: null, non-loginable placeholder hash)
    const landlordIds: number[] = []
    for (const dl of DEMO_LANDLORDS) {
      const u = await prisma.user.upsert({
        where: { email: dl.email },
        update: { fullName: dl.fullName, roles: 'LANDLORD', status: 'ACTIVE', phone: null },
        create: {
          email: dl.email,
          phone: null,
          passwordHash: DEMO_PASSWORD_PLACEHOLDER,
          fullName: dl.fullName,
          roles: 'LANDLORD',
          status: 'ACTIVE',
        },
        select: { id: true },
      })
      landlordIds.push(u.id)
    }

    const areaByCode = new Map(HCMC_AREAS.map((a) => [a.code, a]))
    const effectiveFrom = new Date(Date.UTC(2025, 0, 1))
    const effectiveTo = new Date(Date.UTC(2028, 11, 31))

    let globalSeq = 0

    for (let allocIdx = 0; allocIdx < HCMC_DEMO_ALLOCATIONS.length; allocIdx++) {
      const alloc = HCMC_DEMO_ALLOCATIONS[allocIdx]
      const areaDef = areaByCode.get(alloc.areaCode)
      if (!areaDef) throw new Error(`Unknown HCMC area code: ${alloc.areaCode}`)

      const ownerId = landlordIds[allocIdx % landlordIds.length]
      const mult = areaPriceMultiplier(areaDef.zone)

      // Create 1 demo house per subArea so locations & coordinates spread realistically across the district
      const createdHouses: Array<{
        id: number
        sub: AreaSeedAllocation['subAreas'][number]
        subIdx: number
      }> = []

      for (let sIdx = 0; sIdx < alloc.subAreas.length; sIdx++) {
        const sub = alloc.subAreas[sIdx]
        const houseLat = Number((areaDef.centerLat + sub.latOffset).toFixed(5))
        const houseLng = Number((areaDef.centerLng + sub.lngOffset).toFixed(5))
        const houseName = `[DEMO] Khu lưu trú mẫu TrọMate - ${areaDef.shortLabel} (${sub.ward2025})`
        const houseAddress = `Khu lưu trú minh họa [DEMO], ${sub.ward2025} (${sub.legacyTag}), TP.HCM`

        const house = await prisma.house.create({
          data: {
            name: houseName,
            address: houseAddress,
            latitude: houseLat,
            longitude: houseLng,
            ownerId,
            status: 'ACTIVE',
            isDemo: true,
          },
          select: { id: true },
        })

        // Configure realistic utility rates & service fees so TrueRent works directly from MySQL
        const elecPrice = sIdx % 2 === 0 ? '3500.00' : '3800.00'
        const usePerPersonWater = (allocIdx + sIdx) % 3 === 0
        await prisma.utilityRate.createMany({
          data: [
            {
              houseId: house.id,
              type: 'ELECTRIC',
              price: new Prisma.Decimal(elecPrice),
              effectiveFrom,
              billingMode: null,
            },
            {
              houseId: house.id,
              type: 'WATER',
              price: new Prisma.Decimal(usePerPersonWater ? '90000.00' : '16000.00'),
              effectiveFrom,
              billingMode: usePerPersonWater ? 'PER_PERSON' : 'METERED',
            },
          ],
        })

        await prisma.serviceFee.createMany({
          data: [
            {
              houseId: house.id,
              name: 'Phí rác & vệ sinh hành lang [DEMO]',
              unit: 'ROOM',
              price: new Prisma.Decimal('60000.00'),
              effectiveFrom,
              effectiveTo,
            },
            {
              houseId: house.id,
              name: 'Internet Wi-Fi cáp quang [DEMO]',
              unit: 'ROOM',
              price: new Prisma.Decimal('80000.00'),
              effectiveFrom,
              effectiveTo,
            },
          ],
        })

        createdHouses.push({ id: house.id, sub, subIdx: sIdx })
      }

      // Distribute `alloc.count` rooms across the district's demo houses & 8 room archetypes
      for (let i = 0; i < alloc.count; i++) {
        globalSeq += 1
        const targetHouse = createdHouses[i % createdHouses.length]
        const arch = ROOM_ARCHETYPES[(globalSeq + i) % ROOM_ARCHETYPES.length]

        const ratio = ((globalSeq * 37 + i * 19) % 100) / 100
        const rawPrice = (arch.minPrice + (arch.maxPrice - arch.minPrice) * ratio) * mult
        const monthlyPrice = clampRound100k(rawPrice)
        const areaM2 = Math.round(arch.minArea + (arch.maxArea - arch.minArea) * (((globalSeq * 13) % 10) / 10))
        const roomNumber = `DEMO-${areaDef.code}-${String(i + 1).padStart(2, '0')}`

        // Small deterministic coordinate jitter (~120m–450m) inside the ward
        const jitterLat = (((globalSeq * 17) % 11) - 5) * 0.00045
        const jitterLng = (((globalSeq * 23) % 11) - 5) * 0.00045
        const postLat = Number((areaDef.centerLat + targetHouse.sub.latOffset + jitterLat).toFixed(5))
        const postLng = Number((areaDef.centerLng + targetHouse.sub.lngOffset + jitterLng).toFixed(5))

        const room = await prisma.room.create({
          data: {
            houseId: targetHouse.id,
            roomNumber,
            monthlyRent: monthlyPrice,
            area: areaM2,
            capacity: arch.capacity,
            status: 'AVAILABLE',
            isHidden: false,
            description: `Phòng mẫu minh họa ${roomNumber} (${arch.roomType})`,
            inventory: {
              sample: true,
              roomType: arch.roomType,
              amenities: arch.amenities,
            },
          },
          select: { id: true },
        })

        // Disclose full terms on ~75% of demo posts; leave noticeDays null on ~25% to showcase US-130 audit realistically
        const discloseAllTerms = globalSeq % 4 !== 0
        const depositAmount = new Prisma.Decimal(monthlyPrice.toFixed(2))
        const minLeaseMonths = arch.key === 'MINI_APT' || arch.key === 'FURNISHED' ? 12 : 6
        const noticeDays = discloseAllTerms ? 30 : null

        const locationLabel = `Khu minh họa [DEMO], ${targetHouse.sub.ward2025} (${targetHouse.sub.legacyTag}), TP.HCM`
        const title = `${arch.titlePrefix} ${areaM2}m² - ${targetHouse.sub.ward2025} (${areaDef.shortLabel})`
        const content = arch.descTemplate(targetHouse.sub.nearbySpot, areaM2)

        const post = await prisma.post.create({
          data: {
            authorId: ownerId,
            roomId: room.id,
            type: 'FOR_RENT',
            isDemo: true,
            title: title.slice(0, 150),
            content,
            price: new Prisma.Decimal(monthlyPrice.toFixed(2)),
            depositAmount,
            minLeaseMonths,
            noticeDays,
            area: new Prisma.Decimal(areaM2.toFixed(2)),
            location: locationLabel,
            latitude: postLat,
            longitude: postLng,
            blurLocation: true,
            roomType: arch.roomType,
            amenities: arch.amenities,
            status: 'PUBLISHED',
            moderationStatus: 'APPROVED', // Standard FOR_RENT default; moderatedBy remains NULL (zero fake admin verification!)
            moderatedBy: null,
            moderatedAt: null,
          },
          select: { id: true },
        })

        await prisma.postPhoto.createMany({
          data: arch.photos.map((url, idx) => ({
            postId: post.id,
            url,
            sortOrder: idx,
          })),
        })

        await prisma.listingRoomLink.create({
          data: {
            roomId: room.id,
            postId: post.id,
            isPrimary: true,
          },
        })
      }
    }

    return getHcmcDemoStatus(prisma)
  } finally {
    if (shouldDisconnect) await prisma.$disconnect()
  }
}

export async function getHcmcDemoStatus(prismaClient?: PrismaClient): Promise<DemoSeedSummary> {
  const prisma = prismaClient ?? new PrismaClient()
  const shouldDisconnect = !prismaClient

  try {
    const [totalDemoUsers, totalDemoHouses, totalDemoRooms, demoPosts] = await Promise.all([
      prisma.user.count({ where: { email: { endsWith: DEMO_EMAIL_DOMAIN } } }),
      prisma.house.count({ where: { isDemo: true } }),
      prisma.room.count({ where: { house: { isDemo: true } } }),
      prisma.post.findMany({
        where: { isDemo: true },
        select: { location: true, price: true },
      }),
    ])

    const byArea: Record<string, number> = {}
    for (const a of HCMC_AREAS) byArea[a.name] = 0

    let under3M = 0
    let from3Mto5M = 0
    let from5Mto8M = 0
    let above8M = 0

    for (const p of demoPosts) {
      const price = Number(p.price ?? 0)
      if (price < 3_000_000) under3M += 1
      else if (price <= 5_000_000) from3Mto5M += 1
      else if (price <= 8_000_000) from5Mto8M += 1
      else above8M += 1

      for (const a of HCMC_AREAS) {
        if (
          a.code === 'Q1'
            ? p.location.includes('(Quận 1)')
            : p.location.includes(a.name) || a.wards2025.some((w) => p.location.includes(w))
        ) {
          byArea[a.name] = (byArea[a.name] || 0) + 1
          break
        }
      }
    }

    return {
      totalDemoUsers,
      totalDemoHouses,
      totalDemoRooms,
      totalDemoPosts: demoPosts.length,
      byArea,
      byPriceTier: { under3M, from3Mto5M, from5Mto8M, above8M },
    }
  } finally {
    if (shouldDisconnect) await prisma.$disconnect()
  }
}
