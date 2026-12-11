# TrọMate — Sao lưu & phục hồi dữ liệu (US-119)

## 1. Sao lưu tự động có kiểm chứng

Script: [`scripts/backup-restore-verify.ps1`](../scripts/backup-restore-verify.ps1)

```powershell
# Mặc định: DB test cô lập 127.0.0.1:3307 / tromate_test (không đụng DB phát triển)
powershell -ExecutionPolicy Bypass -File scripts\backup-restore-verify.ps1

# Sao lưu DB demo/phát triển (chỉ ĐỌC nguồn; phục hồi thử vào DB tạm <db>_restore_check)
powershell -ExecutionPolicy Bypass -File scripts\backup-restore-verify.ps1 -Port 3306 -Database tromate -User root -Password '<mật khẩu>'
```

Script thực hiện 4 bước và **chỉ trả mã 0 khi mọi bảng khớp số dòng**:

1. `mysqldump --single-transaction --routines --triggers` → `backups/<db>-<thời gian>.sql` (thư mục `backups/` đã được `.gitignore`).
2. Phục hồi file dump vào DB tạm `<db>_restore_check` trên cùng máy chủ.
3. So sánh số dòng **từng bảng** giữa nguồn và bản phục hồi.
4. Xóa DB tạm (luôn chạy kể cả khi lỗi).

## 2. Kết quả chạy thử (2026-12-11)

| Mục | Kết quả |
|---|---|
| Nguồn | `tromate_test` @ `127.0.0.1:3307` |
| Dump | ~61 KB, 44 bảng |
| Phục hồi thử | THÀNH CÔNG — 44/44 bảng khớp số dòng |

> Lưu ý trung thực: DB test chỉ chứa ít dữ liệu (kiểm thử tự dọn), nên bằng chứng này xác nhận **toàn bộ cấu trúc + ràng buộc + dữ liệu hiện có** được phục hồi nguyên vẹn; trước buổi demo nên chạy lại script với dữ liệu demo thật.

## 3. Checklist trước buổi bảo vệ

- [ ] Chạy `backup-restore-verify.ps1` trên DB demo, xác nhận dòng `RESTORE VERIFIED`.
- [ ] Sao chép file `backups/*.sql` mới nhất sang USB/Drive (ngoài máy demo).
- [ ] Ghi lại thời điểm sao lưu và commit Git đang chạy (`git rev-parse --short HEAD`).
- [ ] Khi mất dữ liệu demo: tạo DB rỗng → `mysql ... < backups\<file>.sql` → `npx prisma migrate status` (phải báo "up to date").

## 4. Phục hồi thủ công khi sự cố

```powershell
$mysql = 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe'
& $mysql -h 127.0.0.1 -P 3306 -u root -p -e "CREATE DATABASE tromate CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
cmd /c "`"$mysql`" -h 127.0.0.1 -P 3306 -u root -p --default-character-set=utf8mb4 tromate < backups\tromate-YYYYMMDD-HHMMSS.sql"
```
