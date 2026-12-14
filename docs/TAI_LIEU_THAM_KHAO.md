# TÀI LIỆU THAM KHẢO VÀ NGUỒN THƯ VIỆN SỬ DỤNG TRONG ĐỒ ÁN TRỌMATE

> Danh mục tài liệu tham khảo dưới đây được biên soạn theo chuẩn trích dẫn kỹ thuật IEEE kết hợp quy ước học thuật ngành Công nghệ Thông tin tại Việt Nam. Chỉ liệt kê các tiêu chuẩn kỹ thuật, tài liệu kiến trúc chính thức và các thư viện mã nguồn mở thực sự được tích hợp trong `package.json` và mã nguồn của dự án **TrọMate — PropTech All-in-One**.

---

## 1. Quy trình phát triển phần mềm và Kiến trúc hệ thống

[1] K. Schwaber and J. Sutherland, *The Scrum Guide — The Definitive Guide to Scrum: The Rules of the Game*, Scrum.org, Nov. 2020. [Online]. Available: https://scrumguides.org/

[2] M. Richards and N. Ford, *Fundamentals of Software Architecture: An Engineering Approach*, Sebastopol, CA, USA: O'Reilly Media, 2020. (Tham chiếu mô hình kiến trúc *Modular Monolith* và *Architecture Decision Records — ADR*).

[3] R. C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Upper Saddle River, NJ, USA: Prentice Hall, 2017. (Tham chiếu nguyên tắc tách tầng `Routes` – `Middlewares` – `Domain Services` – `Data Access`).

---

## 2. Công nghệ Frontend, Hệ thống Thiết kế (Design System) và Bản đồ số

[4] Meta Open Source, *React v19 Official Documentation*, 2025. [Online]. Available: https://react.dev/ (Sử dụng `react@^19.3.1` và `react-dom@^19.3.1`).

[5] Meta Platforms, Inc., *Astryx Design System & StyleX Documentation*, 2025. [Online]. Available: https://astryx.atmeta.com/ và https://github.com/meta/astryx (Sử dụng `@astryxdesign/core@^0.7.22`, `@astryxdesign/theme-neutral@^0.7.22`, `@stylexjs/stylex@^0.19.2`, giấy phép MIT).

[6] Microsoft Corporation, *TypeScript 5 Language Specification & Handbook*, 2024. [Online]. Available: https://www.typescriptlang.org/docs/ (Sử dụng `typescript@^5.3.3` xuyên suốt `client`, `server` và `shared`).

[7] Evan You and Vite Contributors, *Vite 5 Next Generation Frontend Tooling Guide*, 2024. [Online]. Available: https://vite.dev/guide/ (Sử dụng `vite@^5.0.11`).

[8] Remix Software / Shopify, *React Router v7 Documentation*, 2025. [Online]. Available: https://reactrouter.com/ (Sử dụng `react-router-dom@^7.18.7`).

[9] Tailwind Labs Inc., *Tailwind CSS v3.4 Documentation*, 2024. [Online]. Available: https://tailwindcss.com/docs (Sử dụng `tailwindcss@^3.4.1`).

[10] V. Agafonkin, *Leaflet — An Open-Source JavaScript Library for Mobile-Friendly Interactive Maps (v1.9.4)*, 2023. [Online]. Available: https://leafletjs.com/ (Giấy phép BSD-2-Clause).

[11] OpenStreetMap Foundation, *Open Data Commons Open Database License (ODbL v1.0) & Nominatim Usage Policy*, 2024. [Online]. Available: https://osmfoundation.org/wiki/Licence và https://operations.osmfoundation.org/policies/nominatim/ (Nguồn dữ liệu bản đồ nền và tra cứu POI mở hợp lệ).

---

## 3. Công nghệ Backend, Thời gian thực và Cơ sở dữ liệu quan hệ

[12] OpenJS Foundation, *Node.js v24 LTS Documentation* và *Express v4.x API Reference*, 2025. [Online]. Available: https://nodejs.org/docs/ và https://expressjs.com/en/4x/api.html (Sử dụng `express@^4.18.2`).

[13] Prisma Data, Inc., *Prisma ORM v5 Reference Documentation — Transactions, Decimal Fixed-Point Arithmetic & MySQL Connector*, 2024. [Online]. Available: https://www.prisma.io/docs (Sử dụng `prisma@^5.8.1` và `@prisma/client@^5.8.1`).

[14] Oracle Corporation, *MySQL 8.4 Reference Manual — InnoDB Row-Level Locking (`SELECT ... FOR UPDATE`), Fixed-Point Types (`DECIMAL`), Functional Key Parts, and Spatial Convenience Functions (`ST_Distance_Sphere`)*, 2025. [Online]. Available: https://dev.mysql.com/doc/refman/8.4/en/

[15] Damien Arrachequesne and Socket.IO Contributors, *Socket.IO v4.8 Server & Client Documentation*, 2024. [Online]. Available: https://socket.io/docs/v4/ (Sử dụng `socket.io@^4.8.4` và `socket.io-client@^4.8.4` cho hệ thống chat thời gian thực).

[16] Colin McDonnell, *Zod TypeScript-First Schema Validation Documentation*, 2025. [Online]. Available: https://zod.dev/ (Sử dụng `zod@^4.6.7`).

---

## 4. Tiêu chuẩn Thanh toán QR, Bảo mật Ứng dụng Web và Kiểm thử tự động

[17] EMVCo, LLC, *EMV QR Code Specification for Payment Systems: Merchant-Presented Mode, Version 1.1*, 2020, và Công ty Cổ phần Thanh toán Quốc gia Việt Nam (NAPAS), *Tiêu chuẩn kỹ thuật VietQR — Chuyển tiền nhanh NAPAS 247 bằng mã QR (Kiểm tổng CRC-16/CCITT-FALSE, đa thức `0x1021`)*, 2021. (Cơ sở triển khai bộ sinh chuỗi EMVCo tại `server/src/services/vietqr.ts` kết hợp thư viện `qrcode@^1.5.4`).

[18] OWASP Foundation, *OWASP Top 10:2021* và *OWASP Application Security Verification Standard (ASVS v4.0.3)*, 2021. [Online]. Available: https://owasp.org/www-project-top-ten/ (Cơ sở thiết kế xác thực JWT `httpOnly` kèm thu hồi phiên `sessions`, băm mật khẩu `bcrypt@^6.0.0`, mã hóa giấy tờ định danh AES-256, tiêu đề bảo mật `helmet@^7.1.0`, giới hạn tần suất request và kiểm tra quyền sở hữu tài nguyên).

[19] IETF, *RFC 7519: JSON Web Token (JWT)*, May 2015, và *RFC 9309: Robots Exclusion Protocol (`robots.txt`)*, Sep. 2022. [Online]. Available: https://datatracker.ietf.org/doc/html/rfc7519 và https://datatracker.ietf.org/doc/html/rfc9309

[20] Anthony Fu and Vitest Contributors, *Vitest v2 Testing Framework Documentation*, 2024. [Online]. Available: https://vitest.dev/ (Sử dụng `vitest@^2.1.9`, `supertest@^6.3.4` và `@testing-library/react@^16.3.2`).

---

## 5. Bảng tổng hợp các gói thư viện chính trong `package.json` của dự án

| Phân hệ | Tên gói thư viện | Phiên bản khai báo | Giấy phép | Vai trò thực tế trong TrọMate |
|---|---|---|---|---|
| `client` | `react`, `react-dom` | `^19.3.1` | MIT | Thư viện dựng giao diện thành phần (SPA) |
| `client` | `react-router-dom` | `^7.18.7` | MIT | Định tuyến phía client và bảo vệ route theo vai trò |
| `client` | `@astryxdesign/core`, `@astryxdesign/theme-neutral` | `^0.7.22` | MIT | Hệ thống UI Component & Design Tokens chuẩn SaaS |
| `client` | `tailwindcss` | `^3.4.1` | MIT | Bố cục đáp ứng (Responsive Desktop/Tablet/Mobile) |
| `client` | `leaflet`, `react-leaflet` | `^1.9.4`, `^5.0.0` | BSD-2 / MIT | Bản đồ tương tác Split-View, bán kính & làm mờ tọa độ |
| `client` | `socket.io-client` | `^4.8.4` | MIT | Kết nối sự kiện nhắn tin và thông báo thời gian thực |
| `client` | `qrcode` | `^1.5.4` | MIT | Kết xuất ảnh mã QR từ chuỗi payload EMVCo VietQR |
| `client` | `axios` | `^1.6.5` | MIT | Giao tiếp REST API tự động đính kèm cookie `httpOnly` |
| `server` | `express` | `^4.18.2` | MIT | Khung ứng dụng RESTful API & chuỗi middleware |
| `server` | `prisma`, `@prisma/client` | `^5.8.1` | Apache-2.0 | ORM truy vấn kiểu an toàn, quản lý Migration & `Decimal` |
| `server` | `mysql2` | `^3.26.1` | MIT | Trình điều khiển kết nối MySQL 8.4 hiệu năng cao |
| `server` | `socket.io` | `^4.8.4` | MIT | Máy chủ WebSocket thời gian thực xác thực qua JWT |
| `server` | `bcrypt` | `^6.0.0` | MIT | Băm mật khẩu một chiều (cost factor chuẩn bảo mật) |
| `server` | `jsonwebtoken` | `^9.0.3` | MIT | Ký và xác minh JWT tích hợp `jti` & `tokenVersion` |
| `server` | `helmet`, `cors`, `cookie-parser` | `^7.1.0`, `^2.8.5`, `^1.4.7` | MIT | Bảo vệ HTTP headers, kiểm soát Origin & đọc cookie |
| `server` | `zod` | `^4.6.7` | MIT | Xác thực dữ liệu đầu vào nghiêm ngặt tại tầng API |
| `server` & `client` | `vitest`, `supertest` | `^2.1.9`, `^6.3.4` | MIT | Kiểm thử đơn vị và tích hợp HTTP (351 test cases PASS) |
