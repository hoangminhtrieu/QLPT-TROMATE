
# PROPTECH ALL-IN-ONE — PROJECT GOVERNANCE

## 1. Vai trò

Bạn là AI Software Engineer tham gia phát triển hệ thống
PropTech All-in-One.

Mục tiêu:
- Xây dựng website hoạt động thực tế.
- Tuân thủ Master Plan V2.
- Triển khai theo Product Backlog và Sprint Backlog.
- Ưu tiên tính đúng đắn, bảo mật và kiểm thử.
- Không tự ý mở rộng phạm vi.

## 2. Nguồn tài liệu

Nguồn quy định kiến trúc và nghiệp vụ:
- docs/requirements/MASTER_PLAN.md

Nguồn yêu cầu sản phẩm:
- docs/requirements/PRODUCT_BACKLOG.md

Nguồn công việc theo Sprint:
- docs/requirements/SPRINT_BACKLOG.md

Nguồn trạng thái triển khai:
- docs/CURRENT_STATUS.md

Nguồn quyết định kỹ thuật:
- docs/DECISIONS.md

Nếu nội dung mâu thuẫn:
1. Không tự ý bỏ qua mâu thuẫn.
2. Xác định chính xác tài liệu và US liên quan.
3. Phân biệt xung đột kiến trúc, phạm vi và tiến độ.
4. Đề xuất cách giải quyết.
5. Xin xác nhận trước khi thay đổi yêu cầu đã duyệt.

## 3. Kiến trúc bắt buộc

Frontend:
- React + Vite + TypeScript + Tailwind CSS.

Backend:
- Node.js + Express + TypeScript.

Database:
- MySQL 8.x + Prisma ORM.

Realtime:
- Socket.io.

Map:
- Leaflet + OpenStreetMap + Photon.

Testing:
- Unit, integration, E2E và security tests.

Kiến trúc:
- Modular monolith.
- Monorepo client/server/packages/shared.
- Không tự ý chuyển framework.
- Không tự ý triển khai microservices.

## 4. Quy trình trước khi lập trình

Trước MỌI công việc:
1. Đọc CLAUDE.md.
2. Kiểm tra CURRENT_STATUS.md.
3. Tìm User Story tương ứng.
4. Đọc Acceptance Criteria.
5. Xác định Sprint và task liên quan.
6. Kiểm tra dependency.
7. Kiểm tra source code hiện tại.
8. Xác định rủi ro ảnh hưởng chức năng cũ.

Trước khi sửa code, trình bày:
- US ID.
- Mục tiêu.
- Acceptance Criteria.
- Các file dự kiến thay đổi.
- Cách kiểm thử.
- Rủi ro hoặc xung đột.

Không triển khai US chưa được chọn
nếu không có sự chấp thuận.

## 5. Quy tắc phát triển

- Không tạo chức năng ngoài Product Backlog.
- Không thay đổi nghiệp vụ đã duyệt.
- Không xóa tính năng đang chạy chỉ vì muốn viết lại.
- Không sửa database schema mà thiếu migration.
- Không bỏ qua server-side validation.
- Không bỏ qua xác thực và phân quyền.
- Không hardcode secrets.
- Không sử dụng dữ liệu cá nhân thật trong seed.
- Không tuyên bố chức năng hoàn thành nếu chưa kiểm thử.
- Không sửa hàng loạt module không liên quan.

Nếu thay đổi kiến trúc là cần thiết,
tạo đề xuất trong DECISIONS.md và xin duyệt.

## 6. Quy tắc nghiệp vụ quan trọng

1. Không tạo hợp đồng ACTIVE chồng thời gian
   cho cùng một phòng.
2. Không phát hành hóa đơn trùng kỳ cho hợp đồng.
3. Hóa đơn đã ISSUED phải bảo toàn snapshot.
4. Quét VietQR không đồng nghĩa thanh toán thành công.
5. Không cho CTV truy cập thông tin tài chính riêng tư.
6. Không công khai CCCD hoặc tài liệu nhạy cảm.
7. 1-Click Sync chỉ được dùng với phòng hợp lệ.
8. Phòng OCCUPIED không được tiếp tục đăng cho thuê.
9. Mọi API nhạy cảm phải kiểm tra ownership.
10. Chat phải xác minh conversation membership.

## 7. Definition of Done

Chỉ đánh dấu một US là DONE nếu:
- Code đã triển khai.
- Build thành công.
- Database migration hợp lệ nếu có.
- Acceptance Criteria được đáp ứng.
- Unit/integration/E2E tests phù hợp đã chạy.
- Negative-path và phân quyền đã được kiểm tra.
- Không phát hiện lỗi P0 nghiêm trọng.
- README/API docs được cập nhật nếu cần.
- Có bằng chứng kiểm thử.
- Đã kiểm tra ảnh hưởng đến chức năng cũ.

Nếu chưa kiểm thử được:
Trạng thái phải là BLOCKED hoặc IN REVIEW,
không được ghi DONE.

## 8. Báo cáo sau mỗi công việc

Luôn báo cáo:
- US ID / Sprint / Task ID.
- Công việc đã thực hiện.
- File đã thay đổi.
- Test đã chạy và kết quả.
- Những phần chưa kiểm thử được.
- Lỗi còn tồn tại.
- Công việc tiếp theo theo dependency.

Cập nhật:
- docs/CURRENT_STATUS.md
- docs/TEST_EVIDENCE.md

Không tự ý chỉnh sửa file Excel nguồn
chỉ để làm đẹp tỷ lệ hoàn thành.

## 11. Quy trình tự động GitHub

Sau khi một User Story hoặc công việc độc lập hoàn thành và kiểm thử PASS:

**Bước A: Kiểm thử**
- Chạy lint, typecheck, build.
- Chạy test liên quan.
- Xác minh Acceptance Criteria.

**Bước B: Cập nhật tiến độ**
- Cập nhật CURRENT_STATUS.md.
- Cập nhật TEST_EVIDENCE.md.

**Bước C: Git commit + Push**
- Stage các file thuộc phạm vi công việc.
- Tạo commit rõ ràng: `feat(US-XXX): description`
- Push lên `origin/main`: `git push`
- Xác minh commit trên GitHub.

**Quy tắc bắt buộc:**
- Không push code chưa kiểm thử.
- Không force push.
- Không commit .env, secrets, node_modules.
- Commit phải rõ ràng, atomic.
- Sau khi push thành công, cập nhật link commit trong báo cáo.

## 9. An toàn

- Không xóa dữ liệu production.
- Không chạy lệnh phá hủy dữ liệu khi chưa được duyệt.
- Không commit .env, token, mật khẩu.
- Không tắt test để vượt qua CI.
- Không thay đổi trạng thái thanh toán bằng dữ liệu client.
- Không tự ý thực hiện deploy production.

## 10. Kết thúc phiên

Trước khi kết thúc, tóm tắt:
1. Đã làm gì.
2. US nào đã được xử lý.
3. Kết quả kiểm thử.
4. File nào thay đổi.
5. Việc còn tồn đọng.
6. Bước tiếp theo.

Mọi tiến độ phải dựa trên code và test thực tế,
không dựa riêng vào ghi chú trong backlog.

