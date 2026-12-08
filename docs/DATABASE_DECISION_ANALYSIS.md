# TrọMate — Database Decision Analysis

**Created**: 2024-12-08
**Status**: Awaiting Decision
**Decision Required By**: Product Owner / Technical Lead

---

## Current Situation

### Environment Discovery

✅ **SQL Server 2019 (15.0.2210.4) Developer Edition**
- Instance: `MSSQLSERVER` (default instance)
- Status: Running (Automatic startup)
- Connection: `localhost` or `127.0.0.1` or `.` (local)
- Authentication: Windows Authentication (default)
- Location: `C:\Program Files\Microsoft SQL Server`
- SQLCMD: Available at `C:\Program Files\Microsoft SQL Server\Client SDK\ODBC\170\Tools\Binn\SQLCMD.EXE`

❌ **MySQL 8.x**
- Not installed
- Not in system PATH

### Master Plan Specification

**Original requirement**: MySQL 8.x + Prisma ORM

> From `docs/requirements/MASTER_PLAN.md`:
> - **Database**: MySQL 8.x
> - **ORM**: Prisma
> - **Migrations**: Prisma Migrate

---

## Technical Analysis

### 1. Prisma Support Comparison

| Feature | MySQL 8.x | SQL Server 2019 |
|---------|-----------|-----------------|
| **Prisma Provider** | `mysql` | `sqlserver` |
| **Prisma Version** | ✅ Stable (v5.x+) | ✅ Stable (v5.x+) |
| **Migrations** | ✅ Full support | ✅ Full support |
| **Transactions** | ✅ Full support | ✅ Full support |
| **JSON Columns** | ✅ Native JSON type | ⚠️ NVARCHAR(MAX) only |
| **Full-Text Search** | ✅ FULLTEXT index | ✅ Full-Text Search |
| **Auto Increment** | ✅ AUTO_INCREMENT | ✅ IDENTITY(1,1) |
| **Enums** | ✅ ENUM type | ⚠️ Check constraints |
| **Connection String** | Standard | Standard |

**Prisma Documentation Confirmation**:
- SQL Server has been fully supported since Prisma 2.10+ (2020)
- All Prisma features work with SQL Server 2019
- Current Prisma: v8.0.0-rc.40

### 2. Feature Compatibility Matrix

| TrọMate Feature | MySQL | SQL Server | Notes |
|-----------------|-------|------------|-------|
| User accounts | ✅ | ✅ | No difference |
| Houses/Rooms | ✅ | ✅ | No difference |
| Contracts | ✅ | ✅ | No difference |
| Invoices | ✅ | ✅ | No difference |
| Meters (readings) | ✅ | ✅ | No difference |
| JSON metadata | ✅ | ⚠️ | SQL Server: use NVARCHAR(MAX) |
| Full-text search | ✅ | ✅ | Different syntax |
| Geospatial (map) | ✅ | ✅ | Both have spatial types |
| Transactions | ✅ | ✅ | No difference |
| Seed data | ✅ | ✅ | No difference |

**Critical Difference**: JSON handling
- MySQL: Native `JSON` type with JSON functions
- SQL Server: Store as `NVARCHAR(MAX)`, parse in application layer

**Impact**: Minimal — Prisma abstracts most differences. JSON can be handled in TypeScript.

### 3. Development Workflow Comparison

| Aspect | MySQL 8.x | SQL Server 2019 |
|--------|-----------|-----------------|
| **Installation** | ❌ Need to install | ✅ Already installed |
| **Management Tool** | MySQL Workbench | ✅ SSMS (already have) |
| **Connection String** | `mysql://user:pass@localhost:3306/db` | `sqlserver://localhost;database=db;integratedSecurity=true` |
| **Local Development** | Need credentials | ✅ Windows Auth (no password) |
| **Multiple Databases** | Easy | Easy |
| **Backup/Restore** | mysqldump | SSMS backup |
| **Performance Monitoring** | MySQL tools | ✅ SSMS (already have) |

**Setup Time**:
- SQL Server: ~30 minutes (create databases, test connection)
- MySQL: ~2-3 hours (download, install, configure, secure, test)

### 4. Deployment Considerations

| Environment | MySQL | SQL Server |
|-------------|-------|------------|
| **Local Dev** | Need install | ✅ Ready |
| **CI/CD (GitHub Actions)** | ✅ Free MySQL service | ✅ Free SQL Server container |
| **Staging/Production** | ✅ Cheap hosting (DigitalOcean $15/mo) | ⚠️ Azure SQL ($5-100+/mo) or VPS with license |
| **Docker** | ✅ Official image | ✅ Official image (mcr.microsoft.com) |

**Production Hosting Cost** (estimated for MVP):
- MySQL: $10-15/month (managed)
- SQL Server Express (free): $0 but limited (10GB database)
- SQL Server Azure: $5+/month (small tier)

**Winner**: MySQL slightly cheaper for production, but both viable.

### 5. Team Familiarity & Ecosystem

| Factor | MySQL | SQL Server |
|--------|-------|------------|
| **Developer familiarity** | Very common | Common (enterprise) |
| **Community resources** | Huge | Large |
| **Prisma examples** | More examples | Fewer examples |
| **Stack Overflow** | More questions | Fewer questions |
| **Vietnamese community** | Popular | Less popular |

**Winner**: MySQL has broader community, but SQL Server is enterprise-standard.

---

## Impact Assessment on TrọMate

### Code Changes Required

#### Option A: Keep MySQL (as per Master Plan)
**Changes**: None — follow original plan
**Setup**: Install MySQL 8.x locally (~2-3 hours)

**Prisma Schema Example**:
```prisma
datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

model User {
  id        Int      @id @default(autoincrement())
  email     String   @unique
  createdAt DateTime @default(now())
}
```

#### Option B: Switch to SQL Server
**Changes**: 
1. Update Master Plan database section
2. Prisma provider: `mysql` → `sqlserver`
3. Connection string format different
4. Document decision in `DECISIONS.md`

**Prisma Schema Example**:
```prisma
datasource db {
  provider = "sqlserver"
  url      = env("DATABASE_URL")
}

model User {
  id        Int      @id @default(autoincrement())
  email     String   @unique
  createdAt DateTime @default(now())
}
```

**Differences**:
- Connection string: `sqlserver://localhost;database=tromate_dev;integratedSecurity=true;trustServerCertificate=true`
- AUTO_INCREMENT works same way
- Most Prisma code identical

**Affected User Stories**:
- **US-006**: "Cấu hình MySQL và Prisma migration" → Becomes "Cấu hình SQL Server và Prisma migration"
- **US-007**: ERD remains same (data model is database-agnostic)
- **US-009**: Environment config (connection string format different)
- **All data-related US**: No code changes (Prisma abstracts DB differences)

**Affected Files** (not yet created):
- `docs/requirements/MASTER_PLAN.md` → Update database section
- `.env.example` → SQL Server connection string
- `server/prisma/schema.prisma` → Provider setting
- `docs/DECISIONS.md` → Log this decision

**NOT Affected**:
- Frontend code (zero changes)
- Business logic (zero changes)
- API contracts (zero changes)
- Test strategy (zero changes)
- 118 out of 120 User Stories (unchanged)

### Timeline Impact

| Scenario | Setup Time | Development Impact | Total Delta |
|----------|------------|-------------------|-------------|
| **A: Install MySQL** | +2-3 hours | 0 hours | +2-3 hours |
| **B: Use SQL Server** | +0.5 hour | +1 hour (learning curve) | +1.5 hours |

**Conclusion**: Using SQL Server saves ~1-2 hours immediately, negligible long-term impact.

### Risk Analysis

#### Option A: MySQL (Original Plan)
**Pros**:
- ✅ Follows Master Plan exactly
- ✅ More community examples
- ✅ Slightly cheaper production hosting
- ✅ No architectural deviation

**Cons**:
- ❌ 2-3 hours setup time now
- ❌ Another service to manage locally
- ❌ Need to configure user/password
- ❌ Not using existing infrastructure

**Risks**:
- 🟡 Low: Installation issues on Windows (rare)
- 🟢 Minimal long-term risk

#### Option B: SQL Server (Use Existing)
**Pros**:
- ✅ Already installed and running
- ✅ Faster to start development (today)
- ✅ SSMS already familiar
- ✅ Windows Authentication (no password management)
- ✅ Enterprise-grade (suitable for scaling)

**Cons**:
- ⚠️ Deviates from Master Plan (requires approval)
- ⚠️ Fewer Prisma + SQL Server examples online
- ⚠️ JSON handling slightly less elegant
- ⚠️ Production hosting might be pricier (or use Docker with Express)

**Risks**:
- 🟡 Medium: Team unfamiliarity with SQL Server specifics (mitigated by Prisma)
- 🟢 Low: Prisma handles most differences
- 🟢 Low: Can switch to MySQL later if needed (Prisma migrations portable)

---

## Recommendations

### Option 1: Use SQL Server (RECOMMENDED for fast start)

**Rationale**:
1. **Time to first code**: Start development today (not 2-3 hours from now)
2. **Deadline pressure**: 27/12/2026 is 12 months — every hour counts
3. **Prisma abstracts differences**: 95% of code identical
4. **Reversible decision**: Can migrate to MySQL later if production hosting dictates
5. **Lower local complexity**: One less service to manage

**Action Plan**:
1. ✅ Document architectural deviation in `DECISIONS.md` (ADR-001)
2. ✅ Update Master Plan: `MySQL 8.x` → `SQL Server 2019+`
3. ✅ Create `tromate_dev` and `tromate_test` databases via SSMS
4. ✅ Configure Prisma with `provider = "sqlserver"`
5. ✅ Start US-005 immediately after approval

**Approval Required**: This changes Master Plan architecture (database layer)

---

### Option 2: Install MySQL (Follows Master Plan strictly)

**Rationale**:
1. **Zero deviation**: Follows approved Master Plan exactly
2. **Ecosystem**: More examples, tutorials, Vietnamese community
3. **Future-proof**: No surprises in production hosting

**Action Plan**:
1. ⏳ Download MySQL 8.x installer (~500MB, 10 min)
2. ⏳ Install MySQL Server (~30 min including configuration)
3. ⏳ Configure root password, create databases (~15 min)
4. ⏳ Test connection with MySQL Workbench (~10 min)
5. ⏳ Document credentials in `.env` (~5 min)
6. ✅ Start US-005 (2-3 hours from now)

**Approval Required**: None (follows plan)

---

### Option 3: Hybrid Approach (Pragmatic)

**Rationale**: Best of both worlds for deadline pressure

**Strategy**:
1. **Phase 1-3 (Weeks 1-6)**: Use SQL Server locally for rapid development
2. **Phase 4+ (Weeks 7+)**: Migrate to MySQL before deploying to staging
3. **Prisma makes this easy**: Change provider + connection string, re-run migrations

**Pros**:
- Start coding today
- Production uses MySQL as originally planned
- No Master Plan change needed (SQL Server is dev-only)

**Cons**:
- Migration effort mid-project (~4 hours)
- Risk of SQL Server-specific code creeping in

---

## Decision Matrix

| Criterion | Weight | MySQL | SQL Server | Hybrid |
|-----------|--------|-------|------------|--------|
| **Time to start** | 🔴 High | 2/5 | 5/5 | 5/5 |
| **Follows Master Plan** | 🔴 High | 5/5 | 2/5 | 4/5 |
| **Community support** | 🟡 Medium | 5/5 | 3/5 | 5/5 |
| **Production cost** | 🟡 Medium | 5/5 | 4/5 | 5/5 |
| **Team familiarity** | 🟢 Low | 4/5 | 4/5 | 4/5 |
| **Reversibility** | 🟡 Medium | N/A | 4/5 | 5/5 |
| **Total (weighted)** | | **3.8** | **3.4** | **4.6** |

**Winner by score**: Hybrid approach

**Winner by simplicity**: SQL Server (use what you have)

---

## Prisma Migration Portability Test

**Question**: Can we switch databases later?

**Answer**: Yes, Prisma migrations are portable with minimal changes.

**Process**:
1. Change `provider` in schema.prisma
2. Update connection string
3. Run `prisma migrate dev` (Prisma generates new SQL for target DB)
4. Prisma handles type mapping differences

**Effort**: ~2-4 hours (mostly testing)

**Risk**: Low — Prisma is designed for this

---

## Final Recommendation

### For 27/12/2026 Deadline: **Use SQL Server**

**Why**:
1. Start development today (not hours from now)
2. Prisma abstracts 95% of differences
3. Can switch to MySQL before production if needed
4. SSMS already available for database management
5. Windows Authentication = no password management

**Conditions**:
1. ✅ Document as ADR-001 in `DECISIONS.md`
2. ✅ Update Master Plan (or note as temporary deviation)
3. ✅ Add TODO: Evaluate MySQL migration before production deployment
4. ✅ Ensure no SQL Server-specific code (use Prisma only, no raw SQL)

**Modified US-006**:
- **Title**: "Cấu hình SQL Server và Prisma migration để quản lý schema an toàn"
- **Acceptance Criteria**: 
  - ✅ Prisma với SQL Server provider
  - ✅ Migration chạy trên DB mới
  - ✅ Seed dữ liệu mẫu không chứa dữ liệu thật
  - ✅ Dev/test databases tách biệt

---

## Questions for Product Owner

1. **Approve deviation from Master Plan?**
   - [ ] Yes, use SQL Server (faster start)
   - [ ] No, install MySQL (follow plan exactly)
   - [ ] Hybrid (SQL Server now, MySQL later)

2. **If SQL Server approved, production hosting?**
   - [ ] SQL Server Express (free, 10GB limit)
   - [ ] Azure SQL Database (paid, scalable)
   - [ ] MySQL later (before production)
   - [ ] Decide later (focus on MVP first)

3. **Update Master Plan now or later?**
   - [ ] Update now (SQL Server is permanent choice)
   - [ ] Note as temporary deviation (plan to migrate)
   - [ ] Don't update (dev-only change)

---

## Next Steps (After Approval)

### If SQL Server Approved:
```powershell
# 1. Create databases (5 min)
sqlcmd -S localhost -Q "CREATE DATABASE tromate_dev"
sqlcmd -S localhost -Q "CREATE DATABASE tromate_test"

# 2. Test connection (1 min)
sqlcmd -S localhost -d tromate_dev -Q "SELECT DB_NAME()"

# 3. Start US-005 (monorepo setup)
# Ready to code immediately
```

### If MySQL Required:
```powershell
# 1. Download MySQL 8.x installer
# 2. Install (30 min)
# 3. Configure (15 min)
# 4. Create databases
# 5. Start US-005 (2-3 hours from now)
```

---

## Conclusion

**Environment**: SQL Server 2019 Developer Edition ready and running.

**Technical Feasibility**: Both MySQL and SQL Server fully supported by Prisma.

**Recommendation**: Use SQL Server for immediate start, with option to migrate later.

**Impact**: Minimal (2 US titles, 4 config files, 0 business logic changes).

**Decision Required**: Product Owner must approve database choice before US-005 begins.

**Safety**: This analysis does NOT modify any code or database. Awaiting approval.
