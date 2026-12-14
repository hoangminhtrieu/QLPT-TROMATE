# TrọMate — Software Requirements Specification (SRS)

> Tài liệu **sinh tự động** từ `Sprint_Backlog_PropTech_120_US_V4.xlsx` (nội dung US, tiêu chí chấp nhận, phụ thuộc) và `TROMATE_SPRINT_REPORT.xlsx` (trạng thái). Không bổ sung yêu cầu ngoài Backlog chính thức.

## 1. Giới thiệu

TrọMate là nền tảng PropTech All-in-One: quản lý khu trọ/phòng/hợp đồng/điện nước/hóa đơn/thanh toán VietQR cho chủ trọ và marketplace tìm phòng (bản đồ, chat, CTV) cho người tìm trọ.

**Công nghệ:** React 19 + Vite + TypeScript + Tailwind + Meta Astryx · Node.js/Express + Prisma · MySQL 8.4 · Socket.IO · Leaflet/OpenStreetMap.

## 2. Vai trò

| Vai trò | Mô tả |
|---|---|
| LANDLORD | Chủ trọ — sở hữu khu trọ, phòng, hợp đồng, hóa đơn |
| TENANT | Khách thuê — xem hợp đồng/hóa đơn, báo chuyển khoản, gửi yêu cầu bảo trì |
| SEEKER | Người tìm trọ — tìm phòng, bản đồ, chat |
| CTV / COLLABORATOR | Cộng tác viên — chỉ thấy kho phòng được chủ trọ cấp phép |
| ADMIN | Quản trị viên — kiểm duyệt bài đăng và báo cáo |

## 3. Tổng quan phạm vi

Backlog chính thức: **134 User Story**; hoàn thành (DONE) tại thời điểm cập nhật tài liệu: **132** (chỉ còn `US-040` `PARTIAL` chờ ảnh bàn giao thực tế và `US-133` `NOT STARTED` chờ nộp báo cáo chính thức).

## 4. Yêu cầu chức năng theo Epic

### E01 Nền tảng & thiết kế

| US | Vai trò | Yêu cầu | Tiêu chí chấp nhận | Sprint | Phụ thuộc | Trạng thái |
|---|---|---|---|---|---|---|
| US-001 | Nhóm đồ án | Là Nhóm đồ án, tôi muốn ghi nhận persona của 4 nhóm người dùng để định hình hành trình sử dụng. | Có persona Landlord/CTV/Seeker/Tenant; mỗi persona có mục tiêu và vấn đề cụ thể | Sprint 01 |  | DONE |
| US-002 | Product Owner | Là Product Owner, tôi muốn quản lý phạm vi MVP và tính năng mở rộng để ưu tiên theo giá trị. | Danh sách MVP/R2/R3 được duyệt; thay đổi phạm vi có lý do và lịch sử | Sprint 01 |  | DONE |
| US-003 | Người dùng | Là Người dùng, tôi muốn xem giao diện responsive trên điện thoại và desktop để thao tác thuận tiện. | Trang chính hiển thị 360px và desktop không tràn ngang; điều hướng thao tác được | Sprint 01 |  | DONE |
| US-004 | Người dùng | Là Người dùng, tôi muốn dùng bộ giao diện nhất quán để ít nhầm lẫn. | Design tokens màu/chữ/khoảng cách được áp dụng; có trạng thái loading/empty/error | Sprint 01 |  | DONE |
| US-005 | Lập trình viên | Là Lập trình viên, tôi muốn khởi tạo monorepo client/server bằng TypeScript để phát triển thống nhất. | Vite/React/Tailwind và Express chạy local; README cài đặt rõ ràng | Sprint 01 |  | DONE |
| US-006 | Lập trình viên | Là Lập trình viên, tôi muốn cấu hình MySQL và Prisma migration để quản lý schema an toàn. | Migration chạy trên DB mới; seed dữ liệu mẫu không chứa dữ liệu thật | Sprint 01 | US-005 | DONE |
| US-007 | Nhóm đồ án | Là Nhóm đồ án, tôi muốn có ERD và quy tắc nghiệp vụ chuẩn để tránh thiếu quan hệ. | ERD mô tả khóa chính/ngoại, unique và quan hệ; có quy tắc trạng thái | Sprint 01 | US-005 | DONE |
| US-008 | Lập trình viên | Là Lập trình viên, tôi muốn công bố API contract OpenAPI để kết nối frontend/backend nhất quán. | Có route, request, response, HTTP error mẫu; API được kiểm thử | Sprint 01 | US-005 | DONE |
| US-009 | Lập trình viên | Là Lập trình viên, tôi muốn dùng môi trường dev/test tách biệt để tránh lộ dữ liệu. | Có .env.example; secrets không commit; DB test không dùng dữ liệu người thật | Sprint 01 | US-005 | DONE |
| US-010 | Nhóm đồ án | Là Nhóm đồ án, tôi muốn tự động kiểm tra lint/typecheck/build trong CI để phát hiện lỗi sớm. | Push/PR chạy lint, typecheck, build; thất bại báo trạng thái rõ | Sprint 01 | US-005 | DONE |

### E02 Tài khoản & phân quyền

| US | Vai trò | Yêu cầu | Tiêu chí chấp nhận | Sprint | Phụ thuộc | Trạng thái |
|---|---|---|---|---|---|---|
| US-011 | Khách | Là Khách, tôi muốn tạo tài khoản bằng email và mật khẩu để tham gia hệ thống. | Email hợp lệ/duy nhất; mật khẩu được hash; không lộ password trong phản hồi | Sprint 02 | US-005 | DONE |
| US-012 | Người dùng | Là Người dùng, tôi muốn đăng nhập và đăng xuất an toàn để sử dụng chức năng theo tài khoản. | Sai thông tin trả lỗi chung; đăng xuất vô hiệu hóa phiên phù hợp | Sprint 02 | US-006 | DONE |
| US-013 | Người dùng | Là Người dùng, tôi muốn khôi phục mật khẩu qua liên kết có hạn để lấy lại tài khoản. | Token một lần và có TTL; đổi thành công làm token cũ mất hiệu lực | Sprint 02 | US-006 | DONE |
| US-014 | Người dùng | Là Người dùng, tôi muốn chỉnh sửa hồ sơ và ảnh đại diện để cập nhật thông tin. | Chỉ chủ tài khoản sửa; kiểm tra độ dài/định dạng và loại file | Sprint 02 | US-006 | DONE |
| US-015 | Quản trị viên | Là Quản trị viên, tôi muốn gán một tài khoản nhiều vai trò để phù hợp người dùng kiêm chủ trọ. | UserRole n-n; thêm/xóa role có audit; không tự nâng quyền | Sprint 02 | US-006 | DONE |
| US-016 | Chủ trọ | Là Chủ trọ, tôi muốn chỉ xem và sửa tài sản mình sở hữu để bảo vệ dữ liệu khu trọ. | Truy cập houseId người khác trả 403/404; kiểm thử API trực tiếp | Sprint 02 | US-006 | DONE |
| US-017 | CTV | Là CTV, tôi muốn chỉ xem nguồn phòng được cấp phép để tránh lộ thông tin khách thuê. | Không truy cập hợp đồng/CCCD/hóa đơn; thu hồi quyền có hiệu lực | Sprint 02 | US-006 | DONE |
| US-018 | Người dùng | Là Người dùng, tôi muốn được bảo vệ khỏi đăng nhập thử liên tục để giảm brute force. | Rate limit và khóa tạm có cấu hình; có thông báo lỗi an toàn | Sprint 02 | US-006 | DONE |
| US-019 | Người dùng | Là Người dùng, tôi muốn quản lý các phiên đăng nhập để kiểm soát truy cập. | Có thời hạn phiên; đăng xuất mọi thiết bị theo chính sách | Sprint 02 | US-006 | DONE |
| US-020 | Quản trị viên | Là Quản trị viên, tôi muốn xem nhật ký thay đổi quyền nhạy cảm để điều tra sự cố. | Log actor/time/action/target; chỉ admin được xem | Sprint 02 | US-006 | DONE |

### E03 Khu trọ & cấu hình

| US | Vai trò | Yêu cầu | Tiêu chí chấp nhận | Sprint | Phụ thuộc | Trạng thái |
|---|---|---|---|---|---|---|
| US-021 | Chủ trọ | Là Chủ trọ, tôi muốn thêm khu trọ với tên, địa chỉ, tọa độ để quản lý nhiều cơ sở. | Bắt buộc tên/địa chỉ; tọa độ hợp lệ; house thuộc owner | Sprint 03 | US-017 | DONE |
| US-022 | Chủ trọ | Là Chủ trọ, tôi muốn sửa thông tin khu trọ để cập nhật dữ liệu. | Chỉ owner sửa; có cập nhật timestamp; lỗi trường được hiển thị | Sprint 03 | US-016 | DONE |
| US-023 | Chủ trọ | Là Chủ trọ, tôi muốn ngưng hoạt động khu trọ để ẩn cơ sở không còn vận hành. | Ngưng hoạt động không xóa hợp đồng/hóa đơn; ẩn khỏi tìm kiếm | Sprint 03 | US-016 | DONE |
| US-024 | Chủ trọ | Là Chủ trọ, tôi muốn xem danh sách và lọc khu trọ để chọn cơ sở cần quản lý. | Có phân trang; lọc theo tên/trạng thái; chỉ hiện nhà sở hữu | Sprint 03 | US-016 | DONE |
| US-025 | Chủ trọ | Là Chủ trọ, tôi muốn đặt thông tin tài khoản ngân hàng theo khu trọ để tạo QR đúng người nhận. | Kiểm tra tài khoản/số ngân hàng; hiển thị xác nhận trước lưu | Sprint 03 | US-016 | DONE |
| US-026 | Chủ trọ | Là Chủ trọ, tôi muốn cài giá điện theo ngày hiệu lực để tính đúng kỳ. | Có thời điểm hiệu lực; bản giá cũ không bị ghi đè | Sprint 03 | US-016 | DONE |
| US-027 | Chủ trọ | Là Chủ trọ, tôi muốn cài giá nước theo ngày hiệu lực để tính đúng kỳ. | Cho phép loại tính theo đồng hồ/người; lưu lịch sử thay đổi | Sprint 03 | US-016 | DONE |
| US-028 | Chủ trọ | Là Chủ trọ, tôi muốn cấu hình các phí dịch vụ để tính đủ các khoản. | Phí có đơn vị và kỳ hiệu lực; tổng phí preview đúng | Sprint 03 | US-016 | DONE |
| US-029 | Chủ trọ | Là Chủ trọ, tôi muốn phân quyền nhân sự quản lý một khu trọ để ủy quyền vận hành. | Quyền giới hạn theo house; thu hồi không còn xem dữ liệu | Sprint 03 | US-016 | DONE |
| US-030 | Chủ trọ | Là Chủ trọ, tôi muốn xem tổng quan số phòng và tình trạng khu trọ để ra quyết định nhanh. | Thống kê trống/thuê/bảo trì đồng nhất trạng thái thực tế | Sprint 03 | US-016 | DONE |

### E04 Phòng & tài sản

| US | Vai trò | Yêu cầu | Tiêu chí chấp nhận | Sprint | Phụ thuộc | Trạng thái |
|---|---|---|---|---|---|---|
| US-031 | Chủ trọ | Là Chủ trọ, tôi muốn thêm phòng vào khu trọ để quản lý danh mục phòng. | Số phòng duy nhất trong một nhà; diện tích/giá không âm | Sprint 04 | US-021 | DONE |
| US-032 | Chủ trọ | Là Chủ trọ, tôi muốn sửa mô tả, giá và sức chứa phòng để đảm bảo thông tin chính xác. | Chỉ owner sửa; có validation; hợp đồng cũ không bị đổi giá | Sprint 04 | US-031 | DONE |
| US-033 | Chủ trọ | Là Chủ trọ, tôi muốn tải nhiều ảnh phòng để trình bày phòng rõ ràng. | Giới hạn loại/kích thước; sắp xếp ảnh; xóa ảnh không để link hỏng | Sprint 04 | US-031 | DONE |
| US-034 | Chủ trọ | Là Chủ trọ, tôi muốn quản lý tiện ích và nội thất phòng để kiểm kê đầy đủ. | Lưu danh sách tiện ích/tài sản; sửa không làm mất biên bản cũ | Sprint 04 | US-031 | DONE |
| US-035 | Chủ trọ | Là Chủ trọ, tôi muốn xem sơ đồ phòng bằng trạng thái màu và chữ để biết phòng trống nhanh. | Trạng thái AVAILABLE/OCCUPIED/MAINTENANCE; không dựa riêng màu | Sprint 04 | US-031 | DONE |
| US-036 | Chủ trọ | Là Chủ trọ, tôi muốn đánh dấu phòng bảo trì để không cho thuê nhầm. | Không chuyển bảo trì khi đang có hợp đồng hiệu lực nếu không xử lý | Sprint 04 | US-031 | DONE |
| US-037 | Chủ trọ | Là Chủ trọ, tôi muốn tạm ẩn phòng khỏi danh sách cho thuê để chủ động tiếp thị. | Phòng ẩn không xuất hiện ở danh sách công khai; dữ liệu quản trị giữ nguyên | Sprint 04 | US-031 | DONE |
| US-038 | Chủ trọ | Là Chủ trọ, tôi muốn xem lịch sử sử dụng một phòng để tra cứu chu kỳ thuê. | Hiển thị hợp đồng theo thời gian; chỉ người có quyền xem | Sprint 04 | US-031 | DONE |
| US-039 | Chủ trọ | Là Chủ trọ, tôi muốn đính kèm biên bản bàn giao tài sản để đối chiếu khi trả phòng. | Có ngày/ người xác nhận; lưu snapshot vật dụng | Sprint 04 | US-031 | DONE |
| US-040 | Chủ trọ | Là Chủ trọ, tôi muốn xem cảnh báo phòng có dữ liệu không đầy đủ để hoàn thiện trước đăng tin. | Cảnh báo thiếu giá/diện tích/ảnh; không phát hành bài đồng bộ thiếu trường bắt buộc | Sprint 04 | US-031 | PARTIAL |

### E05 Hợp đồng & cư dân

| US | Vai trò | Yêu cầu | Tiêu chí chấp nhận | Sprint | Phụ thuộc | Trạng thái |
|---|---|---|---|---|---|---|
| US-041 | Chủ trọ | Là Chủ trọ, tôi muốn lập hợp đồng DRAFT cho phòng để khởi tạo kỳ thuê. | Có ngày bắt đầu/kết thúc, tiền cọc, tiền thuê và người thuê hợp lệ | Sprint 05 | US-031 | DONE |
| US-042 | Chủ trọ | Là Chủ trọ, tôi muốn thêm nhiều người ở cùng một hợp đồng để quản lý cư dân. | Tenant link đúng contract; không trùng một người trong hợp đồng | Sprint 05 | US-041 | DONE |
| US-043 | Chủ trọ | Là Chủ trọ, tôi muốn kích hoạt hợp đồng và cập nhật phòng để bắt đầu quản lý lưu trú. | Không có hợp đồng ACTIVE chồng kỳ cho cùng phòng; cập nhật nguyên tử | Sprint 05 | US-041 | DONE |
| US-044 | Chủ trọ | Là Chủ trọ, tôi muốn gia hạn hợp đồng để duy trì kỳ thuê. | Ngày gia hạn hợp lệ; lưu lịch sử kỳ cũ; không chồng kỳ | Sprint 05 | US-041 | DONE |
| US-045 | Chủ trọ | Là Chủ trọ, tôi muốn kết thúc hợp đồng và bàn giao để trả phòng đúng quy trình. | Có lý do/ngày kết thúc; không xóa hóa đơn lịch sử; trạng thái phòng đồng bộ | Sprint 05 | US-041 | DONE |
| US-046 | Chủ trọ | Là Chủ trọ, tôi muốn ghi nhận tiền đặt cọc và hoàn cọc để minh bạch nghĩa vụ. | Có chứng từ/số tiền/ngày; không cho giá trị âm; người xác nhận | Sprint 05 | US-041 | DONE |
| US-047 | Khách thuê | Là Khách thuê, tôi muốn xem hợp đồng mà mình tham gia để kiểm tra quyền lợi. | Chỉ tenant của contract xem; không xem tài liệu riêng tư người khác | Sprint 05 | US-041 | DONE |
| US-048 | Chủ trọ | Là Chủ trọ, tôi muốn lưu giấy tờ định danh có kiểm soát để xác minh hồ sơ khi cần. | Tùy chọn; storage private, quyền kiểm tra server, không ghi link công khai | Sprint 05 | US-041 | DONE |
| US-049 | Khách thuê | Là Khách thuê, tôi muốn yêu cầu xóa dữ liệu hồ sơ theo chính sách để bảo vệ quyền riêng tư. | Có quy trình tiếp nhận; kết quả và căn cứ lưu giữ được ghi nhận | Sprint 05 | US-041 | DONE |
| US-050 | Chủ trọ | Là Chủ trọ, tôi muốn nhận cảnh báo hợp đồng gần hết hạn để chủ động gia hạn. | Cảnh báo đúng ngưỡng cấu hình; không gửi lặp vô hạn | Sprint 05 | US-041 | DONE |

### E06 Điện nước & dịch vụ

| US | Vai trò | Yêu cầu | Tiêu chí chấp nhận | Sprint | Phụ thuộc | Trạng thái |
|---|---|---|---|---|---|---|
| US-051 | Chủ trọ | Là Chủ trọ, tôi muốn tạo đồng hồ điện gắn với phòng để theo dõi tiêu thụ. | Mã đồng hồ duy nhất trong phạm vi; có loại và ngày bắt đầu | Sprint 06 | US-041 | DONE |
| US-052 | Chủ trọ | Là Chủ trọ, tôi muốn tạo đồng hồ nước hoặc chọn kiểu tính theo người để tính tiền phù hợp. | Cấu hình đơn vị và phương pháp; không vừa tính hai phương pháp cùng kỳ | Sprint 06 | US-051 | DONE |
| US-053 | Chủ trọ | Là Chủ trọ, tôi muốn ghi chỉ số điện theo kỳ để tính sản lượng. | Chỉ số mới không nhỏ hơn cũ trừ trường hợp reset được duyệt; một kỳ không trùng | Sprint 06 | US-051 | DONE |
| US-054 | Chủ trọ | Là Chủ trọ, tôi muốn ghi chỉ số nước theo kỳ để tính sản lượng. | Kỳ/đồng hồ duy nhất; ghi người chốt và thời điểm | Sprint 06 | US-051 | DONE |
| US-055 | Chủ trọ | Là Chủ trọ, tôi muốn xem chỉ số kỳ trước tự động để giảm nhập sai. | Tự lấy chỉ số hợp lệ gần nhất; có nguồn đối chiếu | Sprint 06 | US-051 | DONE |
| US-056 | Chủ trọ | Là Chủ trọ, tôi muốn xác nhận thao tác reset/thay đồng hồ để xử lý tình huống thực tế. | Có lý do và bằng chứng; không sinh lượng tiêu thụ âm | Sprint 06 | US-051 | DONE |
| US-057 | Chủ trọ | Là Chủ trọ, tôi muốn xem bảng lịch sử điện nước của phòng để phát hiện bất thường. | Sắp xếp theo kỳ; chỉ owner/nhân sự được quyền xem | Sprint 06 | US-051 | DONE |
| US-058 | Chủ trọ | Là Chủ trọ, tôi muốn thêm phụ phí hoặc giảm trừ theo kỳ để xử lý phát sinh. | Khoản điều chỉnh có mô tả/số tiền; snapshot vào hóa đơn | Sprint 06 | US-051 | DONE |
| US-059 | Khách thuê | Là Khách thuê, tôi muốn xem minh bạch chỉ số cũ mới và đơn giá để kiểm tra tiền điện nước. | Hiển thị công thức và kỳ áp dụng; không xem số liệu phòng khác | Sprint 06 | US-051 | DONE |
| US-060 | Chủ trọ | Là Chủ trọ, tôi muốn được cảnh báo tăng tiêu thụ bất thường để kiểm tra đồng hồ. | Có ngưỡng tùy chỉnh; cảnh báo không tự thay hóa đơn | Sprint 06 | US-051 | DONE |

### E07 Hóa đơn & công nợ

| US | Vai trò | Yêu cầu | Tiêu chí chấp nhận | Sprint | Phụ thuộc | Trạng thái |
|---|---|---|---|---|---|---|
| US-061 | Chủ trọ | Là Chủ trọ, tôi muốn tạo hóa đơn nháp theo hợp đồng và kỳ để thu tiền hàng tháng. | Không trùng contract+period với hóa đơn hiệu lực; có mã hóa đơn | Sprint 07 | US-041; US-053 | DONE |
| US-062 | Chủ trọ | Là Chủ trọ, tôi muốn tính tiền thuê theo snapshot hợp đồng để tránh đổi tiền lịch sử. | Giá lấy từ hợp đồng/kỳ; không tính từ giá phòng mới | Sprint 07 | US-061 | DONE |
| US-063 | Chủ trọ | Là Chủ trọ, tôi muốn tính tiền điện từ chỉ số và đơn giá để giảm lỗi. | Có test (new-old)*rate và các trường hợp reset | Sprint 07 | US-061 | DONE |
| US-064 | Chủ trọ | Là Chủ trọ, tôi muốn tính nước và phí dịch vụ để đủ khoản thu. | Phí thể hiện từng dòng, đúng cấu hình kỳ | Sprint 07 | US-061 | DONE |
| US-065 | Chủ trọ | Là Chủ trọ, tôi muốn xem preview hóa đơn trước phát hành để kiểm tra tổng tiền. | Tổng bằng tổng dòng trừ giảm giá; làm tròn theo quy tắc | Sprint 07 | US-061 | DONE |
| US-066 | Chủ trọ | Là Chủ trọ, tôi muốn phát hành hóa đơn không thể sửa âm thầm để giữ tính toàn vẹn. | DRAFT→ISSUED; điều chỉnh sau phát hành bằng nghiệp vụ minh bạch | Sprint 07 | US-061 | DONE |
| US-067 | Chủ trọ | Là Chủ trọ, tôi muốn hủy hóa đơn sai và lưu lịch sử để xử lý nhầm lẫn. | VOID có lý do/actor/time; không xóa chứng từ tài chính | Sprint 07 | US-061 | DONE |
| US-068 | Khách thuê | Là Khách thuê, tôi muốn xem hóa đơn theo tài khoản để thanh toán đúng kỳ. | Chỉ tenant của hợp đồng xem; hiển thị chi tiết và trạng thái | Sprint 07 | US-061 | DONE |
| US-069 | Khách thuê | Là Khách thuê, tôi muốn mở liên kết chia sẻ hóa đơn có thời hạn để tra cứu nhanh không cần đăng nhập. | Token entropy cao; TTL/revoke; ẩn trường thông tin nhạy cảm | Sprint 07 | US-061 | DONE |
| US-070 | Chủ trọ | Là Chủ trọ, tôi muốn lọc hóa đơn theo kỳ, khu trọ, trạng thái để theo dõi công nợ. | Phân trang; thống kê chưa thu/đã thu; chỉ phạm vi nhà có quyền | Sprint 07 | US-061 | DONE |

### E08 VietQR & thanh toán

| US | Vai trò | Yêu cầu | Tiêu chí chấp nhận | Sprint | Phụ thuộc | Trạng thái |
|---|---|---|---|---|---|---|
| US-071 | Khách thuê | Là Khách thuê, tôi muốn xem VietQR chứa đúng thông tin thụ hưởng để chuyển khoản nhanh. | QR có bank/account/amount/reference; kiểm tra dữ liệu trước sinh | Sprint 08 | US-066 | DONE |
| US-072 | Khách thuê | Là Khách thuê, tôi muốn sao chép số tiền và nội dung chuyển khoản để giảm sai sót. | Copy đúng dữ liệu hóa đơn; có phản hồi thành công | Sprint 08 | US-071 | DONE |
| US-073 | Khách thuê | Là Khách thuê, tôi muốn gửi thông báo đã chuyển khoản để yêu cầu đối chiếu. | Chỉ tạo PENDING_VERIFICATION; không tự PAID | Sprint 08 | US-071 | DONE |
| US-074 | Chủ trọ | Là Chủ trọ, tôi muốn xác nhận giao dịch thực nhận để cập nhật thanh toán. | Lưu người xác nhận/ngày/số tiền/reference; không xác nhận hai lần cùng giao dịch | Sprint 08 | US-071 | DONE |
| US-075 | Chủ trọ | Là Chủ trọ, tôi muốn ghi nhận thanh toán từng phần để theo dõi nợ còn lại. | Có PARTIALLY_PAID; số dư = total - paid; không âm | Sprint 08 | US-071 | DONE |
| US-076 | Chủ trọ | Là Chủ trọ, tôi muốn hủy hoặc điều chỉnh giao dịch nhập sai để giữ sổ thu chính xác. | Có reversal/audit; tổng thanh toán tính lại đúng | Sprint 08 | US-071 | DONE |
| US-077 | Chủ trọ | Là Chủ trọ, tôi muốn đối soát danh sách giao dịch theo hóa đơn để kiểm tra khoản thu. | Liệt kê transaction/ref/số tiền/ngày; lọc giao dịch chưa đối soát | Sprint 08 | US-071 | DONE |
| US-078 | Chủ trọ | Là Chủ trọ, tôi muốn chia sẻ hóa đơn qua tính năng chia sẻ của thiết bị để gửi qua Zalo thuận tiện. | Web Share hỗ trợ thì chia sẻ; fallback copy link; không tự tuyên bố đã gửi | Sprint 08 | US-071 | DONE |
| US-079 | Chủ trọ | Là Chủ trọ, tôi muốn cấu hình nhắc hóa đơn chưa thanh toán để giảm nợ quá hạn. | Có tùy chọn bật/tắt; tránh gửi trùng; có thông tin kỳ và số tiền tối thiểu | Sprint 08 | US-071 | DONE |
| US-080 | Chủ trọ | Là Chủ trọ, tôi muốn xem báo cáo tổng thu, còn nợ theo thời gian để nắm dòng tiền. | Dữ liệu từ payments hợp lệ; lọc house và khoảng ngày; đối chiếu tổng | Sprint 08 | US-071 | DONE |

### E09 Bài đăng & mạng xã hội

| US | Vai trò | Yêu cầu | Tiêu chí chấp nhận | Sprint | Phụ thuộc | Trạng thái |
|---|---|---|---|---|---|---|
| US-081 | Người đăng | Là Người đăng, tôi muốn tạo bài FOR_RENT có thông tin phòng để tiếp cận người tìm trọ. | Bắt buộc tiêu đề/giá/vị trí; validate ảnh; trạng thái DRAFT | Sprint 09 | US-011 | DONE |
| US-082 | Người thuê | Là Người thuê, tôi muốn tạo bài tìm người ở ghép để tìm bạn cùng phòng. | Loại ROOMMATE, mô tả và phạm vi chia sẻ đúng; có báo cáo bài | Sprint 09 | US-081 | DONE |
| US-083 | Người dùng | Là Người dùng, tôi muốn tạo bài REVIEW phòng trọ để chia sẻ kinh nghiệm. | Loại REVIEW có tiêu chí nội dung; qua kiểm duyệt phù hợp | Sprint 09 | US-081 | DONE |
| US-084 | Người đăng | Là Người đăng, tôi muốn sửa bài nháp hoặc bài đã đăng để cập nhật nội dung. | Chỉ author sửa; lưu updatedAt; không tự mất trạng thái kiểm duyệt | Sprint 09 | US-081 | DONE |
| US-085 | Người đăng | Là Người đăng, tôi muốn ẩn hoặc đóng bài hết nhu cầu để tránh thông tin sai. | Ẩn khỏi feed/map; bài và tương tác lịch sử còn cho tác giả | Sprint 09 | US-081 | DONE |
| US-086 | Người tìm trọ | Là Người tìm trọ, tôi muốn xem bảng tin có phân trang để khám phá bài đăng. | Infinite scroll không lặp trang; chỉ bài public đúng trạng thái | Sprint 09 | US-081 | DONE |
| US-087 | Người tìm trọ | Là Người tìm trọ, tôi muốn lọc bảng tin theo giá và khu vực để tìm đúng nhu cầu. | Giá tối thiểu/tối đa hợp lệ; kết quả đúng điều kiện | Sprint 09 | US-081 | DONE |
| US-088 | Người dùng | Là Người dùng, tôi muốn thích hoặc bỏ thích bài đăng để bày tỏ quan tâm. | Like unique user-post; tổng đếm cập nhật đúng | Sprint 09 | US-081 | DONE |
| US-089 | Người dùng | Là Người dùng, tôi muốn lưu hoặc bỏ lưu bài đăng để xem lại sau. | Save unique; có mục bài đã lưu chỉ chủ tài khoản thấy | Sprint 09 | US-081 | DONE |
| US-090 | Người dùng | Là Người dùng, tôi muốn bình luận và trả lời bình luận để thảo luận bài đăng. | Parent comment hợp lệ; không XSS; tác giả có quyền quản lý nội dung mình | Sprint 09 | US-081 | DONE |

### E10 1-Click Sync & CTV

| US | Vai trò | Yêu cầu | Tiêu chí chấp nhận | Sprint | Phụ thuộc | Trạng thái |
|---|---|---|---|---|---|---|
| US-091 | Chủ trọ | Là Chủ trọ, tôi muốn xem trước bài đăng tạo từ phòng trống để đảm bảo dữ liệu công khai đúng. | Preview giá/diện tích/ảnh/vị trí; không chứa CCCD/hợp đồng | Sprint 10 | US-031; US-081 | DONE |
| US-092 | Chủ trọ | Là Chủ trọ, tôi muốn xuất bản tin cho thuê chỉ bằng một thao tác để giảm nhập lặp. | Chỉ owner và room AVAILABLE được publish; bài có roomId nguồn | Sprint 10 | US-091 | DONE |
| US-093 | Chủ trọ | Là Chủ trọ, tôi muốn được ngăn đăng trùng một phòng để tránh spam. | Cảnh báo khi có bài ACTIVE cùng room; xử lý cập nhật thay vì tạo vô hạn | Sprint 10 | US-091 | DONE |
| US-094 | Chủ trọ | Là Chủ trọ, tôi muốn tự đánh dấu bài RENTED khi phòng có người thuê để không quảng cáo phòng hết. | Khi contract ACTIVE, tin gắn phòng chuyển RENTED theo quy tắc | Sprint 10 | US-091 | DONE |
| US-095 | Chủ trọ | Là Chủ trọ, tôi muốn nhận cảnh báo khi giá hoặc ảnh phòng thay đổi để không để tin lỗi thời. | Đánh dấu needs_update; không ghi đè bài do tác giả biên tập | Sprint 10 | US-091 | DONE |
| US-096 | Chủ trọ | Là Chủ trọ, tôi muốn mở lại bài khi phòng trở trống để đăng nhanh trở lại. | Chỉ phòng AVAILABLE; xác nhận preview; status có audit | Sprint 10 | US-091 | DONE |
| US-097 | Chủ trọ | Là Chủ trọ, tôi muốn mời CTV liên kết với một khu trọ để mở rộng kênh quảng bá. | Partnership có invite/accept/revoke; không lộ số liệu tài chính | Sprint 10 | US-091 | DONE |
| US-098 | CTV | Là CTV, tôi muốn xem kho nguồn phòng được cấp để chọn phòng đăng phù hợp. | Chỉ xem trường public và quyền còn hiệu lực | Sprint 10 | US-091 | DONE |
| US-099 | CTV | Là CTV, tôi muốn đăng bài gắn mã giới thiệu nguồn phòng để theo dõi hiệu quả. | Ref code duy nhất; ghi mã vào lead; không cấp quyền sửa phòng | Sprint 10 | US-091 | DONE |
| US-100 | Chủ trọ | Là Chủ trọ, tôi muốn xem lịch sử giới thiệu của CTV để đối chiếu khách do CTV mang đến. | Có lead timestamp, trạng thái; hoa hồng không tự xác nhận là đã trả | Sprint 10 | US-091 | DONE |

### E11 Bản đồ, tìm kiếm & chat

| US | Vai trò | Yêu cầu | Tiêu chí chấp nhận | Sprint | Phụ thuộc | Trạng thái |
|---|---|---|---|---|---|---|
| US-101 | Người tìm trọ | Là Người tìm trọ, tôi muốn xem bản đồ Split-View kết hợp danh sách để so sánh vị trí và giá. | List/marker đồng bộ; có attribution; mobile dùng tab/list | Sprint 11 | US-086 | DONE |
| US-102 | Người tìm trọ | Là Người tìm trọ, tôi muốn xem ghim giá trên bản đồ để so sánh nhanh. | Giá marker trùng dữ liệu bài; không hiện tin đã thuê | Sprint 11 | US-101 | DONE |
| US-103 | Người tìm trọ | Là Người tìm trọ, tôi muốn tìm trọ trong bán kính quanh điểm chọn để chọn chỗ ở thuận tiện. | Distance Sphere dùng longitude/latitude đúng; lọc bán kính chính xác | Sprint 11 | US-101 | DONE |
| US-104 | Người tìm trọ | Là Người tìm trọ, tôi muốn tìm địa chỉ bằng ô gợi ý để chọn tâm tìm kiếm. | Có debounce/cache; lỗi API có nhập vị trí thủ công | Sprint 11 | US-101 | DONE |
| US-105 | Người tìm trọ | Là Người tìm trọ, tôi muốn lọc kết hợp giá, bán kính và tiện ích để thu hẹp kết quả. | Lọc đồng thời đúng; kết quả rỗng có gợi ý đổi điều kiện | Sprint 11 | US-101 | DONE |
| US-106 | Người tìm trọ | Là Người tìm trọ, tôi muốn xem khoảng cách và vị trí đã làm mờ khi cần để bảo vệ vị trí chủ nhà. | Không lộ tọa độ phòng riêng tư; hiển thị km được định dạng | Sprint 11 | US-101 | DONE |
| US-107 | Người tìm trọ | Là Người tìm trọ, tôi muốn bắt đầu hội thoại từ bài đăng để hỏi chủ trọ nhanh. | Conversation gắn post; chỉ thành viên truy cập | Sprint 11 | US-101 | DONE |
| US-108 | Người dùng | Là Người dùng, tôi muốn gửi và nhận tin nhắn realtime để trao đổi tức thì. | Socket xác thực; lưu DB; reconnect không mất tin | Sprint 11 | US-101 | DONE |
| US-109 | Người dùng | Là Người dùng, tôi muốn xem inbox và trạng thái đã đọc để theo dõi các liên hệ. | Phân trang inbox; unread chính xác; không xem chat người khác | Sprint 11 | US-101 | DONE |
| US-110 | Người dùng | Là Người dùng, tôi muốn báo cáo hoặc chặn người gửi spam để bảo vệ trải nghiệm. | Block/report có lưu lý do; chặn không gửi tin mới | Sprint 11 | US-101 | DONE |

### E12 Kiểm duyệt, vận hành & QA

| US | Vai trò | Yêu cầu | Tiêu chí chấp nhận | Sprint | Phụ thuộc | Trạng thái |
|---|---|---|---|---|---|---|
| US-111 | Người dùng | Là Người dùng, tôi muốn báo cáo bài đăng đáng nghi để giảm lừa đảo. | Form reason + chi tiết; gửi lặp được giới hạn | Sprint 12 | US-081 | DONE |
| US-112 | Quản trị viên | Là Quản trị viên, tôi muốn xem hàng đợi báo cáo để xử lý theo mức độ. | Lọc open/in-review/resolved; ghi moderator/time | Sprint 12 | US-081 | DONE |
| US-113 | Quản trị viên | Là Quản trị viên, tôi muốn ẩn hoặc khôi phục bài vi phạm để duy trì cộng đồng. | Kiểm tra quyền; lý do bắt buộc; log mọi thao tác | Sprint 12 | US-081 | DONE |
| US-114 | Người đăng | Là Người đăng, tôi muốn nhận thông báo khi bài bị xử lý để biết cách khắc phục. | Có lý do cơ bản; link hướng dẫn chỉnh sửa; không lộ người báo cáo | Sprint 12 | US-081 | DONE |
| US-115 | Khách thuê | Là Khách thuê, tôi muốn gửi yêu cầu bảo trì từ phòng đang thuê để báo sự cố nhanh. | Ticket gắn contract; mô tả + ảnh; chỉ tenant đúng phòng gửi | Sprint 12 | US-041 | DONE |
| US-116 | Chủ trọ | Là Chủ trọ, tôi muốn cập nhật tiến độ xử lý sự cố để quản lý bảo trì. | Trạng thái OPEN/IN_PROGRESS/RESOLVED; ghi người xử lý | Sprint 12 | US-041 | DONE |
| US-117 | Nhóm đồ án | Là Nhóm đồ án, tôi muốn chạy test unit các công thức hóa đơn để giảm sai lệch tiền. | Test tiền phòng/điện/nước/giảm trừ và biên giá trị pass | Sprint 12 | US-041 | DONE |
| US-118 | Nhóm đồ án | Là Nhóm đồ án, tôi muốn chạy integration/E2E các luồng P0 để bảo đảm nghiệm thu. | Test ownership, contract overlap, issue/pay invoice, sync pass | Sprint 12 | US-041 | DONE |
| US-119 | Quản trị hệ thống | Là Quản trị hệ thống, tôi muốn có sao lưu và phục hồi dữ liệu kiểm chứng để tránh mất dữ liệu demo. | Backup tự động hoặc checklist backup; restore thử thành công | Sprint 12 | US-041 | DONE |
| US-120 | Nhóm đồ án | Là Nhóm đồ án, tôi muốn có hồ sơ demo, hiệu năng và bảo mật trước bảo vệ để trình diễn đáng tin. | README/SRS/ERD/test evidence; không còn lỗi blocker; demo script được chạy thử | Sprint 12 | US-041 | DONE |

### Chưa phân Epic

| US | Vai trò | Yêu cầu | Tiêu chí chấp nhận | Sprint | Phụ thuộc | Trạng thái |
|---|---|---|---|---|---|---|
| US-121 | Quản trị viên | Là Admin, tôi muốn ghi nhận bằng chứng, người kiểm tra và ngày xác minh (mới) | Admin ghi nhận loại bằng chứng, tóm tắt công khai, mã hồ sơ nội bộ, người kiểm tra, ngày xác minh & ngày hết hạn kèm AuditLog; chặn non-ADMIN (403) và tin DEMO (400). | Phase 2 (Trust & TrueRent) | US-015, US-083, US-134 | DONE |
| US-122 | Hệ thống | Hệ thống thu hồi nhãn xác minh hết hạn hoặc không còn hợp lệ (mới) | Tự động chuyển EXPIRED khi hết hạn, tự thu hồi REVOKED khi sửa giá/địa chỉ/ảnh hoặc bài bị ẩn/phòng hết trống, và hỗ trợ Admin thu hồi thủ công bắt buộc lý do. | Phase 2 (Trust & TrueRent) | US-121 | DONE |
| US-123 | Người tìm trọ | Là Người tìm trọ, tôi muốn nhập mức dùng điện, nước dự kiến để tính chi phí(mới) | Người tìm trọ nhập điện (kWh), nước (m³), số người dự kiến (hoặc chọn 3 mức dùng mẫu + giả định tạm tính cho khoản chưa công bố) trên PostDetailPage & HomePage; tính chính xác bằng Prisma.Decimal (ROUND_HALF_UP), phân biệt rõ với hóa đơn thực tế. | Phase 1 (TrueRent) | US-026, US-027, US-028, US-086 | DONE |
| US-124 | Người tìm trọ | Là Người tìm trọ, tôi muốn xem tổng tiền tháng đầu và chi phí định kỳ (mới) | Hiển thị song song Chi phí định kỳ hàng tháng (phòng + điện + nước + dịch vụ) và Tổng tiền cần chuẩn bị tháng đầu (định kỳ tháng đầu + tiền đặt cọc ban đầu), kèm bảng kê công thức & nguồn dữ liệu từng dòng. | Phase 1 (TrueRent) | US-123, US-041 | DONE |
| US-125 | Người tìm trọ | Là Người tìm trọ, tôi muốn so sánh tổng chi phí tối đa 3 phòng (mới) | Chọn tối đa 3 phòng FOR_RENT để so sánh song song tiền thuê, điện, nước, phụ phí, tiền cọc, tổng định kỳ, tổng tháng đầu và điều kiện thuê bằng đúng công thức Decimal TrueRent đã nghiệm thu. | Phase 2 (Trust & TrueRent) | US-123, US-124 | DONE |
| US-126 | Người tìm trọ | Là Người tìm trọ xem nguồn và thời điểm xác nhận trạng thái phòng (mới) | Hiển thị nguồn xác nhận (Chủ trọ, CTV được ủy quyền, Đồng bộ 1 chạm, Đồng bộ hợp đồng, Admin) và thời điểm xác nhận tình trạng phòng; hỗ trợ làm mới xác nhận khi phòng còn trống thực tế. | Phase 2 (Trust & TrueRent) | US-091, US-094 | DONE |
| US-127 | Hệ thống | Hệ thống đồng bộ hợp đồng với trạng thái bài đăng (mới) | Đồng bộ hai chiều Hợp đồng ↔ Bài đăng: kích hoạt hợp đồng chuyển mọi bài PUBLISHED (cả chủ trọ & CTV qua ListingRoomLink) sang RENTED + gắn cờ DRAFT & chặn xuất bản + thông báo CTV; kết thúc hợp đồng gắn cờ needsUpdate & thông báo chủ trọ mở lại có xác nhận preview; banner đồng bộ trên PostDetailPage. | Phase 1 (TrueRent) | US-043, US-094 | DONE |
| US-128 | Khách thuê / Người tìm trọ | Là Người thuê, tộ muốn nhận cảnh báo khi thông tin phòng quá hạn xác nhận (mới) | Hiển thị banner cảnh báo khi tin quá hạn xác nhận (>14 ngày hoặc phòng gốc đổi giá/ảnh) và gửi thông báo ứng dụng chống trùng lặp cho người đã lưu tin & tác giả. | Phase 2 (Trust & TrueRent) | US-126, US-114 | DONE |
| US-129 | Người tìm trọ | Là Người tìm trọ, tôi muốn sử dụng checklist trước khi đặt cọc (mới) | Checklist an toàn trước khi đặt cọc (RentSafe 6 bước) trên PostDetailPage: lưu trạng thái theo từng bài đăng, thanh tiến độ X/6, nút Đặt lại, tự động đánh dấu 'Cần lưu ý cho tin này' cho các mục gắn với chi phí/điều khoản chưa công bố. | Phase 1 (TrueRent) | US-086 | DONE |
| US-130 | Người tìm trọ | Là Người tìm trọ, tôi muốn xem các điều khoản/chi phí chưa được cung cấp (mới) | Kiểm toán tự động 8 hạng mục chi phí & điều khoản (giá thuê, tiền cọc, giá điện, giá/cách tính nước, phí dịch vụ, diện tích/sức chứa, kỳ hạn tối thiểu, ngày báo trước): tách rõ mục chưa cung cấp, tác động, gợi ý câu hỏi, nút Sao chép câu hỏi & Nhắn tin hỏi ngay. | Phase 1 (TrueRent) | US-028, US-086 | DONE |
| US-131 | Chủ trọ | Là Chủ trọ, tôi muốn chia sẻ liên kết bài đăng minh bạch lên Facebook/Zalo (mới) | Chia sẻ qua Facebook Sharer chính thức, Zalo / Web Share, sao chép đường dẫn (giữ referralCode) và tạo 3 mẫu nội dung chi phí TrueRent minh bạch; không tự đăng bài trái phép, không dùng API lậu. | Phase 2 (Trust & TrueRent) | US-082, US-124 | DONE |
| US-132 | Nhóm đồ án | Hoàn thành báo cáo | Đã hoàn thành bộ báo cáo đồ án `docs/Bao_Cao_Do_An_TroMate.docx` (6 chương + phụ lục, 23 hình thực tế), `So_Do_Kien_Truc.png`, `ERD_TroMate.png`, `DANH_MUC_HINH_ANH.md` & `TAI_LIEU_THAM_KHAO.md` đối chiếu trực tiếp mã nguồn & CSDL. | Pre-Defense Documentation | US-118, US-119, US-120(V4) | DONE |
| US-133 | Nhóm đồ án | Nộp báo cái | [Bắt buộc trước bảo vệ (27/12/2026)] Ước lượng ~2h / Phụ thuộc: US-132. Giữ nguyên văn 'Nộp báo cái' từ ProductBacklog.xlsx (nghĩa: Nộp báo cáo) | Chưa phân Sprint | US-132 | NOT STARTED |

### E12 - Xác minh & Minh bạch (Phase 2)

| US | Vai trò | Yêu cầu | Tiêu chí chấp nhận | Sprint | Phụ thuộc | Trạng thái |
|---|---|---|---|---|---|---|
| US-134 | Người tìm trọ | Là Người tìm trọ, tôi muốn xem chi tiết từng loại xác minh của tin đăng( mới) | [Phương án A — ánh xạ từ dòng 121 ProductBacklog.xlsx] Hiển thị chi tiết 4 hạng mục xác minh Trust Passport kèm bằng chứng, người kiểm tra, thời hạn hiệu lực; không hiển thị nhãn Đã xác minh khi chưa có bằng chứng. | Phase 2 (Trust & TrueRent) | US-086, US-121 | DONE |

## 5. Yêu cầu phi chức năng (đã kiểm chứng trong dự án)

- **Toàn vẹn tiền tệ:** `DECIMAL(12,2)` + `Prisma.Decimal`, làm tròn half-up từng dòng; hóa đơn `ISSUED` bất biến, sửa bằng `VOID` + hóa đơn thay thế.
- **Đồng thời:** khóa hàng `SELECT ... FOR UPDATE` khi xác nhận thanh toán, đăng tin một chạm, kích hoạt hợp đồng.
- **Bảo mật:** JWT + kiểm tra `tokenVersion`, phân quyền theo vai trò & quyền sở hữu, token chia sẻ hóa đơn băm SHA-256, lọc XSS nội dung người dùng, làm mờ tọa độ công khai.
- **Kiểm thử:** xem `docs/TEST_EVIDENCE.md`.
- **Sao lưu/phục hồi:** `scripts/backup-restore-verify.ps1`, xem `docs/BACKUP_RESTORE.md`.
