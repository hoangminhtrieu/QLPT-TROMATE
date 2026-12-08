# TrọMate — Technical Decisions

**Project**: PropTech All-in-One (TrọMate)
**Purpose**: Record architectural decisions and rationale (ADR format)

---

## Overview

This document records all significant technical decisions made during the TrọMate project development. Each decision follows the Architecture Decision Record (ADR) format.

---

## Decision Log

### ADR-001: Use Modular Monolith Architecture

**Date**: 2024-12-07
**Status**: Accepted
**Context**: Need to choose application architecture (monolith vs microservices)

**Decision**: Use Modular Monolith architecture

**Rationale**:
- Project scope is well-defined (125 US)
- Single team developing the system
- Easier to develop and deploy initially
- Can refactor to microservices later if needed
- Reduces operational complexity
- Faster development for MVP

**Consequences**:
- ✅ Simpler deployment and operations
- ✅ Easier debugging and testing
- ✅ Better performance (no network overhead)
- ⚠️ Must maintain clear module boundaries
- ⚠️ Risk of coupling if not disciplined

**Alternatives Considered**:
- Microservices: Rejected due to unnecessary complexity for initial launch
- Serverless: Rejected due to cold start issues and complexity

---

### ADR-002: Use Prisma ORM for Database Access

**Date**: 2024-12-07
**Status**: Accepted
**Context**: Need ORM for database access and schema management

**Decision**: Use Prisma ORM with MySQL

**Rationale**:
- Type-safe database queries (TypeScript integration)
- Automatic migration generation
- Excellent developer experience
- Prevents SQL injection by default
- Good documentation and community

**Consequences**:
- ✅ Type safety reduces bugs
- ✅ Migrations are version controlled
- ✅ Schema is single source of truth
- ⚠️ Learning curve for team
- ⚠️ Some complex queries may need raw SQL

**Alternatives Considered**:
- TypeORM: Good but less type-safe than Prisma
- Sequelize: Older, less modern API
- Raw SQL: Too error-prone, no type safety

---

### ADR-003: Store JWT in httpOnly Cookies

**Date**: 2024-12-07
**Status**: Accepted
**Context**: Need secure session/token storage for authentication

**Decision**: Store JWT tokens in httpOnly cookies (not localStorage)

**Rationale**:
- HttpOnly cookies cannot be accessed by JavaScript (XSS protection)
- Cookies sent automatically with requests
- More secure than localStorage for authentication tokens
- Industry best practice

**Consequences**:
- ✅ Protected against XSS attacks
- ✅ Automatic token inclusion in requests
- ⚠️ Requires CORS configuration
- ⚠️ Need CSRF protection for state-changing operations

**Alternatives Considered**:
- localStorage: Rejected due to XSS vulnerability
- sessionStorage: Same XSS issue as localStorage
- In-memory only: Would lose auth on page refresh

---

### ADR-004: Use React with Vite (not Create React App)

**Date**: 2024-12-07
**Status**: Accepted
**Context**: Need build tool for React frontend

**Decision**: Use Vite as build tool (not Create React App)

**Rationale**:
- Much faster dev server and HMR
- Create React App is deprecated/unmaintained
- Better ESM support
- Modern and actively maintained
- Smaller bundle sizes

**Consequences**:
- ✅ Faster development experience
- ✅ Future-proof choice
- ✅ Better performance
- ⚠️ Some legacy tutorials use CRA (need to adapt)

**Alternatives Considered**:
- Create React App: Rejected (deprecated)
- Next.js: Overkill for SPA, adds SSR complexity
- Webpack: More complex configuration than Vite

---

### ADR-005: Use Tailwind CSS for Styling

**Date**: 2024-12-07
**Status**: Accepted
**Context**: Need CSS framework/approach for consistent UI

**Decision**: Use Tailwind CSS utility-first framework

**Rationale**:
- Rapid UI development with utility classes
- Consistent design system via configuration
- Purges unused CSS automatically
- Good documentation
- Large ecosystem of components

**Consequences**:
- ✅ Fast UI development
- ✅ Consistent spacing and colors
- ✅ Small production bundle
- ⚠️ HTML can look verbose
- ⚠️ Learning curve for utility-first approach

**Alternatives Considered**:
- CSS Modules: More verbose, manual consistency
- Styled Components: Runtime overhead, more code
- Bootstrap: Less flexible, opinionated styling

---

### ADR-006: Encrypt CCCD at Application Level

**Date**: 2024-12-07
**Status**: Accepted
**Context**: Need to store sensitive ID documents (CCCD) securely

**Decision**: Encrypt CCCD numbers at application level before storing in database

**Rationale**:
- CCCD is highly sensitive personal data
- Database-level encryption is not enough (DBA can access)
- Application-level encryption with key management
- Audit all access to CCCD data

**Consequences**:
- ✅ Enhanced security for sensitive data
- ✅ Compliance with privacy requirements
- ✅ Access can be audited
- ⚠️ Requires secure key management
- ⚠️ Cannot search/filter by encrypted fields

**Implementation**:
- Use AES-256 encryption
- Store encryption key in environment variable (not in code)
- Log all decryption operations with user ID and timestamp

---

### ADR-007: Manual Payment Verification (No Auto-Payment)

**Date**: 2024-12-07
**Status**: Accepted
**Context**: VietQR only generates QR codes; does not confirm payment

**Decision**: Require manual verification of payments by landlord

**Rationale**:
- VietQR is just a QR code generator
- Cannot auto-verify payments without bank API integration
- Bank API integration is complex and not in MVP scope
- Manual verification is acceptable for MVP

**Consequences**:
- ✅ Simple implementation for MVP
- ✅ No dependency on third-party payment APIs
- ✅ Landlord maintains control
- ⚠️ Manual work for landlords
- ⚠️ Payment confirmation not instant

**Future Enhancement**:
- R3: Integrate with bank APIs for auto-verification
- Use webhooks or polling to confirm payments

---

### ADR-008: Use Socket.io for Real-time Features

**Date**: 2024-12-07
**Status**: Accepted
**Context**: Need real-time chat and notifications

**Decision**: Use Socket.io for WebSocket communication

**Rationale**:
- Mature and stable library
- Automatic fallback to polling if WebSocket unavailable
- Good documentation
- Easy integration with Express
- Room/namespace support for scaling

**Consequences**:
- ✅ Reliable real-time communication
- ✅ Automatic reconnection
- ✅ Works behind firewalls/proxies
- ⚠️ Stateful connections (need sticky sessions for scaling)

**Alternatives Considered**:
- Raw WebSocket: No fallback mechanism
- Server-Sent Events: One-way only
- Polling: Inefficient and not real-time

---

### ADR-009: Use Leaflet + OpenStreetMap (Not Google Maps)

**Date**: 2024-12-07
**Status**: Accepted
**Context**: Need map integration for property search

**Decision**: Use Leaflet.js with OpenStreetMap tiles

**Rationale**:
- Open source and free (no API costs)
- No usage limits
- Good for MVP
- Can switch to paid provider later if needed
- Leaflet is framework-agnostic

**Consequences**:
- ✅ Zero cost for maps
- ✅ No usage restrictions
- ✅ Flexible provider switching
- ⚠️ Less features than Google Maps
- ⚠️ May need paid provider for production scale

**Alternatives Considered**:
- Google Maps: Expensive, usage limits
- Mapbox: Paid after free tier
- Azure Maps: Microsoft ecosystem lock-in

---

### ADR-010: One Epic Per Sprint

**Date**: 2024-12-07
**Status**: Accepted
**Context**: Need to organize 120 US across 12 sprints

**Decision**: Map one Epic to one Sprint (E01→Sprint 01, etc.)

**Rationale**:
- Clear focus per sprint
- Related features grouped together
- Easier to track progress
- Aligns with business milestones
- Simplifies dependency management

**Consequences**:
- ✅ Clear sprint goals
- ✅ Related features delivered together
- ✅ Easier to demo progress
- ⚠️ Less flexibility to reorder
- ⚠️ May need adjustment based on actual velocity

**Future Adjustments**:
- Can split/merge epics based on velocity
- Can carry over incomplete US to next sprint

---

### ADR-011: Use MySQL 8.4 (Keep Original Architecture)

**Date**: 2024-12-08
**Status**: Accepted
**Context**: 
- Master Plan specified MySQL 8.x as database
- SQL Server 2019 was already installed on development machine
- Need to choose between installing MySQL or switching to SQL Server
- Deadline pressure (27/12/2026 MVP target)

**Decision**: Install MySQL 8.4.13 and follow Master Plan exactly
- Database: MySQL Community Server 8.4.13
- Service: MySQL84 running on port 3306
- Application user: tromate_app
- Database: tromate

**Rationale**:
- Zero deviation from approved Master Plan
- Prisma has excellent MySQL support with more community examples
- Avoid potential issues with SQL Server-specific behaviors
- Production hosting options better known for MySQL
- Vietnamese community more familiar with MySQL

**Consequences**:
- ✅ No architectural deviation
- ✅ Follows Product Owner's original specification
- ✅ More community resources available
- ⚠️ Required 2-3 hours for MySQL installation and configuration
- ✅ SQL Server still available if needed for other purposes

**Alternatives Considered**:
- SQL Server 2019: Rejected to avoid Master Plan deviation
- Hybrid approach: Rejected to keep architecture simple

**Related US**: US-006 (MySQL and Prisma configuration)

---

## Decision Template

Use this template for new decisions:

```markdown
### ADR-XXX: [Decision Title]

**Date**: YYYY-MM-DD
**Status**: Proposed / Accepted / Deprecated / Superseded
**Context**: [What is the issue we're addressing?]

**Decision**: [What we decided to do]

**Rationale**:
- [Reason 1]
- [Reason 2]

**Consequences**:
- ✅ [Positive consequence]
- ⚠️ [Negative consequence or trade-off]

**Alternatives Considered**:
- [Alternative 1]: [Why rejected]
- [Alternative 2]: [Why rejected]

**Implementation Notes** (optional):
- [How to implement]
- [Specific gotchas]
```

---

## Status Definitions

- **Proposed**: Under discussion, not yet decided
- **Accepted**: Approved and being implemented
- **Deprecated**: No longer recommended (but still in use)
- **Superseded**: Replaced by another decision

---

## References

- **Master Plan**: `docs/requirements/MASTER_PLAN.md`
- **Architecture Rules**: `.claude/rules/architecture.md`
- **Security Rules**: `.claude/rules/security.md`
- **Current Status**: `docs/CURRENT_STATUS.md`
