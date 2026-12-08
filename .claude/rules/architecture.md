# Architecture Rules — TrọMate

## Technology Stack (Mandatory)

### Frontend
- **Framework**: React 18+ with Vite
- **Language**: TypeScript (strict mode)
- **Styling**: Tailwind CSS
- **State Management**: React Context API or Zustand (not Redux)
- **HTTP Client**: Axios or Fetch API
- **Routing**: React Router v6+

### Backend
- **Runtime**: Node.js 18+ LTS
- **Framework**: Express.js with TypeScript
- **ORM**: Prisma
- **Database**: MySQL 8.x
- **Authentication**: JWT with httpOnly cookies
- **Validation**: Zod or Joi
- **Real-time**: Socket.io

### Architecture Pattern
- **Style**: Modular Monolith
- **Structure**: Monorepo (client/server/packages/shared)
- **NOT allowed**: Microservices architecture without approval

## Directory Structure

```
├── client/               # Frontend application
│   ├── src/
│   │   ├── components/  # Reusable UI components
│   │   ├── pages/       # Page components
│   │   ├── hooks/       # Custom React hooks
│   │   ├── services/    # API services
│   │   ├── utils/       # Utility functions
│   │   └── types/       # TypeScript types
├── server/              # Backend application
│   ├── src/
│   │   ├── routes/      # API routes
│   │   ├── controllers/ # Request handlers
│   │   ├── services/    # Business logic
│   │   ├── middleware/  # Express middleware
│   │   ├── utils/       # Utility functions
│   │   └── types/       # TypeScript types
├── packages/            # Shared packages
├── shared/              # Shared code between client/server
└── prisma/              # Database schema and migrations
```

## Code Quality Standards

### TypeScript
- Enable `strict: true` in tsconfig.json
- No `any` type without justification
- Explicit return types on exported functions
- Use type inference for local variables

### Error Handling
- All async functions must have try-catch or .catch()
- API errors must return consistent structure: `{ success: false, error: { code, message } }`
- Never expose stack traces to client in production
- Log errors server-side with context

### API Design
- RESTful conventions: GET, POST, PUT/PATCH, DELETE
- Versioning: `/api/v1/...`
- Request validation on every endpoint
- Response format: `{ success: true, data: {...} }` or `{ success: false, error: {...} }`
- HTTP status codes: 200 (OK), 201 (Created), 400 (Bad Request), 401 (Unauthorized), 403 (Forbidden), 404 (Not Found), 500 (Server Error)

### Component Design (Frontend)
- Functional components only (no class components)
- One component per file
- Props interface defined above component
- Extract business logic to custom hooks
- Keep components under 200 lines (extract if larger)

### Service Layer (Backend)
- Business logic in services, not controllers
- Controllers only handle HTTP concerns (request/response)
- Services are framework-agnostic
- One service per domain entity

## Performance Requirements

- Initial page load: < 3 seconds
- API response time: < 500ms (p95)
- Database queries: Use indexes, avoid N+1 queries
- Image optimization: compress and lazy-load
- Code splitting: lazy-load routes

## Testing Requirements

- **Unit tests**: Business logic, utilities, pure functions
- **Integration tests**: API endpoints with real database
- **E2E tests**: Critical user flows (authentication, contract creation, invoice generation)
- **Coverage target**: > 70% for business logic

## Prohibited Actions

1. ❌ Switching frameworks (React → Vue, Express → NestJS) without approval
2. ❌ Adding ORM besides Prisma
3. ❌ Using NoSQL databases without approval
4. ❌ Implementing microservices architecture
5. ❌ Direct database queries bypassing Prisma
6. ❌ Storing secrets in code
7. ❌ Disabling TypeScript strict mode
8. ❌ Committing `node_modules/` or `.env` files

## Change Approval Process

For architectural changes:
1. Document the problem and proposed solution
2. Create entry in `docs/DECISIONS.md`
3. Wait for approval before implementation
4. Update this rule document after approval

## References

- Master Plan: `docs/requirements/MASTER_PLAN.md`
- API Contracts: `docs/api/openapi.yaml` (when available)
- ERD: `docs/architecture/ERD.md` (when available)
