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
