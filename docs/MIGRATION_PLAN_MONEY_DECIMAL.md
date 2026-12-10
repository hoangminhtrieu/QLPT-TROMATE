# Money columns: FLOAT/DOUBLE → DECIMAL(12,2)

Migration `20261210213000_money_decimal_and_replacement` (Sprint 07 hardening, prepares Sprint 08 payments).

## Why
`payments.amount` was `FLOAT` (single precision): `CAST(123456789 AS FLOAT)` reads back as `123456790`, so a 20M+ VND payment could be recorded wrongly. Invoice tables were `DOUBLE`. The ERD specifies `DECIMAL(12,2)` for all of them.

## What changes
| Table | Column | Before | After |
|---|---|---|---|
| `invoices` | `total_amount`, `paid_amount` | DOUBLE | DECIMAL(12,2) |
| `invoice_items` | `quantity`, `unit_price`, `amount` | DOUBLE | DECIMAL(12,2) |
| `payments` | `amount` | FLOAT | DECIMAL(12,2) |
| `invoices` | `replaces_invoice_id` | – | new nullable self-reference |
| `invoices` | index `invoices_one_effective_per_period` | – | unique over contract+period for every status except VOID |

Not changed (outside this step, hold whole VND exactly): `contract.monthly_rent`, `contract.deposit`, `room.monthly_rent`, `utility_adjustments.amount`, meter readings.

## Safe procedure (all steps are scripted)
1. **Backup**: `mysqldump --single-transaction --routines --triggers` to a file outside the repository; record size and SHA-256.
2. **Prove the backup restores**: load it into a scratch database on the isolated test server and compare the table count with the source.
3. **Preflight (read-only)**: `node scripts/money-migration.mjs snapshot <file>` reports, per table, row count, per-row values and sums, and flags any value that would change:
   - more than 2 decimals (would be rounded),
   - `|value| ≥ 10^10` (does not fit),
   - `FLOAT` value above 2^24 (precision already lost when written; cannot be recovered),
   - duplicate non-VOID invoices for one contract and period (the new unique index would fail).
   **Stop if the report is not empty.**
4. **Apply**: `npx prisma migrate deploy`. MySQL runs in `STRICT` mode, so an out-of-range value fails the `ALTER` instead of being clamped.
5. **Verify**: `node scripts/money-migration.mjs compare <file>` snapshots again and compares every row at 2 decimals, the row counts and the new column types.
6. **Rollback** (only if no replacement invoice exists yet): `prisma/rollback/20261210213000_money_decimal_and_replacement.down.sql`, then `prisma migrate resolve --rolled-back <name>`. A rollback restores column types, **not** precision lost by rounding; the backup is the real way back.

## Evidence
- **Rehearsal** on the isolated test server with synthetic awkward data (5 invoices, 5 items, 4 payments): preflight flagged the `12.345` quantity and two `FLOAT` payments; after migrating, every row matched at 2 decimals except one payment (`123456790` shown by the driver vs `123456792` actually stored), which preflight had already flagged. Rollback was run and the migration re-applied successfully.
- **Development database** (`tromate`): the three tables were empty, preflight reported 0 issues, backup restored (28/28 tables), migration applied, compare OK, `migrate status` up to date.
- **Isolated test database**: provisioned as a separate `mysqld` on `127.0.0.1:3307` with a user limited to `tromate_test.*`; credentials live in the git-ignored `server/.env.test`; run tests with `npm run test:isolated`. The Vitest setup refuses to run against any database whose name does not end in `_test` or `_ci`.

## For Sprint 08
`payments.amount` is now `DECIMAL(12,2)` and Prisma returns `Decimal`. Use `server/src/utils/money.ts` (`dec`, `roundVnd`, `sumMoney`) and convert to numbers only at the API boundary.
