# Database Rules — TrọMate

## Database Technology

- **DBMS**: MySQL 8.x
- **ORM**: Prisma
- **Migration Tool**: Prisma Migrate

## Schema Management Rules

### 1. Never Modify Schema Without Migration

❌ **FORBIDDEN**:
- Direct ALTER TABLE commands
- Manual schema changes in production
- Editing migration files after they've been applied

✅ **REQUIRED**:
- Use `prisma migrate dev` for development
- Use `prisma migrate deploy` for production
- Every schema change must have a migration file

### 2. Migration Workflow

```bash
# Create a new migration
npx prisma migrate dev --name descriptive_migration_name

# Check migration status
npx prisma migrate status

# Apply migrations in production (requires approval)
npx prisma migrate deploy
```

### 3. Naming Conventions

**Tables**:
- Singular noun: `User`, `House`, `Room`, `Contract`, `Invoice`
- PascalCase in Prisma schema
- Snake_case in database

**Columns**:
- camelCase in Prisma schema: `createdAt`, `updatedAt`, `ownerId`
- snake_case in database: `created_at`, `updated_at`, `owner_id`

**Indexes**:
- Format: `idx_<table>_<columns>`
- Example: `idx_room_house_id`, `idx_contract_status_dates`

**Foreign Keys**:
- Format: `fk_<table>_<referenced_table>`
- Example: `fk_room_house`, `fk_contract_room`

### 4. Required Fields on Every Table

```prisma
model Example {
  id        Int      @id @default(autoincrement())
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")
  
  @@map("example")
}
```

### 5. Data Integrity Rules

**Referential Integrity**:
- Use foreign keys with appropriate `onDelete` and `onUpdate` actions
- `Cascade`: Delete child records (e.g., Room → delete related Meters)
- `Restrict`: Prevent deletion if references exist (e.g., House with active Contracts)
- `SetNull`: Set reference to null (use sparingly)

**Constraints**:
- Add `@unique` for unique columns (email, room number within house)
- Use `@db.VarChar(length)` for string length limits
- Add CHECK constraints via raw SQL in migrations when needed

### 6. Sensitive Data Protection

**Personal Identifiable Information (PII)**:
- CCCD (ID card numbers): encrypted at application level
- Phone numbers: stored with country code
- Email: indexed for lookup, never exposed in public APIs
- Financial data: access-controlled, audit-logged

**Access Control**:
- Never expose PII in API responses without authorization check
- Log access to sensitive tables (audit trail)
- Retention policy: implement data deletion requests (GDPR-like)

### 7. Query Performance

**Indexing Strategy**:
- Index foreign keys
- Index frequently filtered columns (status, dates)
- Composite indexes for multi-column queries
- Monitor slow queries and add indexes as needed

**Query Optimization**:
- Use `select` to fetch only needed fields
- Use `include` judiciously to avoid over-fetching
- Avoid N+1 queries with `include` or batch queries
- Paginate large result sets

**Example**:
```typescript
// ❌ N+1 query
const houses = await prisma.house.findMany();
for (const house of houses) {
  const rooms = await prisma.room.findMany({ where: { houseId: house.id } });
}

// ✅ Optimized
const houses = await prisma.house.findMany({
  include: { rooms: true }
});
```

### 8. Transaction Management

Use transactions for operations that must succeed or fail together:

```typescript
await prisma.$transaction(async (tx) => {
  // Update room status
  await tx.room.update({
    where: { id: roomId },
    data: { status: 'OCCUPIED' }
  });
  
  // Activate contract
  await tx.contract.update({
    where: { id: contractId },
    data: { status: 'ACTIVE' }
  });
});
```

**Transaction Rules**:
- Contract activation + Room status update must be atomic
- Invoice issuance must snapshot contract data atomically
- Payment recording + Invoice status update must be atomic

### 9. Critical Business Rules

#### Room Occupancy
```sql
-- Only one ACTIVE contract per room at any time
-- Enforced at application level and database constraint
```

#### Invoice Immutability
```sql
-- Once an invoice is ISSUED, its line items cannot be modified
-- Status can only transition: DRAFT → ISSUED → PAID or ISSUED → VOID
```

#### Meter Readings
```sql
-- Current reading must be >= previous reading (unless meter reset documented)
-- Each room can have only one active electric meter and one active water meter
```

### 10. Seeding and Test Data

**Development Seeds**:
- Use realistic but fake data
- Never use real personal information
- Include diverse scenarios (edge cases)

**Test Database**:
- Separate database for integration tests
- Reset between test runs
- Use transactions to rollback test data

### 11. Backup and Recovery

- Database backups: daily automated (not handled by this codebase)
- Migration rollback: document rollback steps in migration PR
- Data loss prevention: soft deletes for critical entities

### 12. Schema Evolution Guidelines

**Adding Columns**:
- New columns should be nullable or have defaults
- If non-nullable, provide backfill strategy

**Removing Columns**:
- Two-phase approach:
  1. Stop using the column in code
  2. Remove column in next migration (after deployment)

**Renaming**:
- Avoid renaming if possible
- If necessary: create new column, migrate data, deprecate old

### 13. Prohibited Actions

1. ❌ Running `prisma migrate reset` on production
2. ❌ Editing applied migration files
3. ❌ Creating migrations without testing locally first
4. ❌ Using raw SQL for business logic (use Prisma queries)
5. ❌ Storing passwords in plaintext
6. ❌ Exposing database credentials in code
7. ❌ Direct database access from frontend

### 14. Emergency Procedures

**If a migration fails in production**:
1. Do NOT panic-modify the database manually
2. Check migration status: `npx prisma migrate status`
3. Review the error logs
4. Create a fix migration or rollback strategy
5. Test the fix in staging first
6. Document the incident in `docs/DECISIONS.md`

## References

- Prisma Documentation: https://www.prisma.io/docs
- ERD: `docs/architecture/ERD.md` (when available)
- Master Plan: `docs/requirements/MASTER_PLAN.md`
