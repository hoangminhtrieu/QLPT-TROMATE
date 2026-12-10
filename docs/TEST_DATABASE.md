# Isolated test database

Automated tests create and delete rows, so they must not run against the development database.
`server/src/test/guardDatabase.ts` makes Vitest refuse to start unless the database name ends in `_test` or `_ci`.

## Why not `tromate_test` on the main server
`tromate_app` only has privileges on `tromate` and `tromate_shadow`, and `tromate_test` does not exist. Creating it and granting rights needs a MySQL administrator account, which this project does not hold, so no workaround was attempted. If you prefer that route, run this once as an administrator:

```sql
CREATE DATABASE tromate_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON tromate_test.* TO 'tromate_app'@'localhost';
```
then put `DATABASE_URL`/`TEST_DATABASE_URL` for it in `server/.env.test`.

## What is used instead: a separate local `mysqld` (the commands that were run)
Only the MySQL Server 8.4 files that are already installed are used. It listens on `127.0.0.1:3307`, has its own data directory and never touches the development server on 3306.

```powershell
$bin  = "C:\Program Files\MySQL\MySQL Server 8.4\bin"
$data = "C:\Users\<you>\.gemini\antigravity\scratch\mysql-test-data"

# once: create the data directory
& "$bin\mysqld.exe" --no-defaults --initialize-insecure --datadir="$data"

# start it (keep it running in its own terminal)
& "$bin\mysqld.exe" --no-defaults --datadir="$data" --port=3307 --bind-address=127.0.0.1 --mysqlx=OFF --max_connections=60

# once: database and a user that can only see tromate_test (pick your own password)
& "$bin\mysql.exe" --no-defaults -u root -h 127.0.0.1 -P 3307 -e "CREATE DATABASE tromate_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; CREATE USER 'tromate_test'@'127.0.0.1' IDENTIFIED BY '<password>'; GRANT ALL PRIVILEGES ON tromate_test.* TO 'tromate_test'@'127.0.0.1';"
```

`server/.env.test` (git-ignored) must contain:
```
DATABASE_URL=mysql://tromate_test:<password>@127.0.0.1:3307/tromate_test
TEST_DATABASE_URL=mysql://tromate_test:<password>@127.0.0.1:3307/tromate_test
```

## Everyday use
```powershell
cd server
npx dotenv -e .env.test -- prisma migrate deploy      # after pulling new migrations
npm run test:isolated -- --no-file-parallelism        # whole suite, same flags as CI
npm run test:isolated -- src/test/invoices.rules.test.ts
```
Start from an empty database before a full run: some older suites count rows, so leftovers from a crashed run can make them fail.
```powershell
& "$bin\mysql.exe" --no-defaults -u root -h 127.0.0.1 -P 3307 -e "DROP DATABASE IF EXISTS tromate_test; CREATE DATABASE tromate_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```
`prisma migrate reset` was deliberately not used (Prisma blocks it for automated agents without explicit user consent).

## Browser checks against the same database
Run a second backend and frontend that point at it, so no development data is involved:
```powershell
# backend (loads .env.test, listens on 3002)
cd server; foreach ($l in Get-Content .env.test) { $k,$v = $l -split '=',2; Set-Item "Env:$k" $v }; $env:PORT='3002'; npx tsx src/index.ts
# frontend (proxy to 3002, port 5180)
cd client; $env:VITE_API_TARGET='http://localhost:3002'; $env:VITE_PORT='5180'; npx vite --strictPort
```
The first load of a fresh Vite server re-optimises dependencies and reloads the page once; wait for it before scripting.
