// Safety net: automated tests create and delete rows, so they must never run against the development database.
// Allowed targets end with `_test` or `_ci`. Set ALLOW_TESTS_ON_NON_TEST_DB=1 only for a deliberate, supervised exception.
const url = process.env.DATABASE_URL ?? ''
const name = url.split('?')[0].split('/').pop() ?? ''

if (!/_(test|ci)$/i.test(name) && process.env.ALLOW_TESTS_ON_NON_TEST_DB !== '1') {
  throw new Error(
    `Refusing to run tests against database "${name}". Point TEST_DATABASE_URL at a *_test or *_ci database ` +
      `(see server/.env.test and "npm run test:isolated").`,
  )
}
