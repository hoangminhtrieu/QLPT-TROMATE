# TrọMate Project

**PropTech All-in-One Platform** - Nền tảng quản lý và tìm phòng trọ

## Project Structure

```
tromate/
├── client/          # Frontend (React + Vite + TypeScript + Tailwind)
├── server/          # Backend (Node.js + Express + TypeScript)
├── shared/          # Shared types and utilities
└── docs/            # Documentation
```

## Prerequisites

- Node.js >= 18.0.0
- npm >= 9.0.0
- MySQL 8.x

## Setup

1. **Clone and install dependencies**:
```bash
npm install
```

2. **Configure environment**:
```bash
cp .env.example .env
# Edit .env and add your MySQL credentials
```

3. **Initialize Prisma**:
```bash
cd server
npm run prisma:generate
npm run prisma:migrate
```

## Development

**Start both frontend and backend**:
```bash
npm run dev
```

Or start them separately:
```bash
# Terminal 1 - Frontend (http://localhost:5173)
npm run dev:client

# Terminal 2 - Backend (http://localhost:3001)
npm run dev:server
```

## Available Scripts

- `npm run dev` - Start both client and server
- `npm run build` - Build all workspaces
- `npm run lint` - Lint all workspaces
- `npm run typecheck` - Type check all workspaces
- `npm run test` - Run tests (when available)

## Tech Stack

### Frontend
- React 18
- Vite
- TypeScript
- Tailwind CSS
- React Router

### Backend
- Node.js
- Express
- TypeScript
- Prisma ORM
- MySQL 8.x

### Architecture
- Modular Monolith
- Monorepo with npm workspaces

## Project Status

Currently in Phase 0: Foundation setup (US-005)

See `docs/CURRENT_STATUS.md` for detailed progress.

## Documentation

- [Product Backlog](docs/requirements/PRODUCT_BACKLOG.md)
- [Sprint Backlog](docs/requirements/SPRINT_BACKLOG.md)
- [Master Plan](docs/requirements/MASTER_PLAN.md)
- [Current Status](docs/CURRENT_STATUS.md)
- [Development Governance](CLAUDE.md)

## License

Private - Educational Project


---

## Trạng thái dự án & hồ sơ (cập nhật Sprint 12)

- **Tiến độ:** xem [docs/CURRENT_STATUS.md](docs/CURRENT_STATUS.md) và [docs/TROMATE_SPRINT_REPORT.xlsx](docs/TROMATE_SPRINT_REPORT.xlsx) (9 sheet: Sprint info, Planned Backlog, Done, Not done, Testing, Demo flow, Criteria, Risks, Next sprint).
- **Yêu cầu:** [docs/SRS.md](docs/SRS.md) (sinh từ Product/Sprint Backlog) · **CSDL:** [ERD thiết kế](docs/architecture/ERD.md), [ERD as-built](docs/architecture/ERD_AS_BUILT.md) · **API:** [docs/api/openapi.yaml](docs/api/openapi.yaml).
- **Kiểm thử:** [docs/TEST_EVIDENCE.md](docs/TEST_EVIDENCE.md).
- **Demo:** [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) · **Sao lưu/phục hồi:** [docs/BACKUP_RESTORE.md](docs/BACKUP_RESTORE.md).

### Chạy kiểm thử

```bash
# Server — dùng DB test cô lập (127.0.0.1:3307/tromate_test, xem docs/TEST_DATABASE.md)
npm run test:isolated --workspace=server -- --no-file-parallelism
npm test --workspace=client
npm run lint && npm run typecheck && npm run build
```

### Sao lưu & phục hồi có kiểm chứng

```powershell
powershell -ExecutionPolicy Bypass -File scripts\backup-restore-verify.ps1
```
