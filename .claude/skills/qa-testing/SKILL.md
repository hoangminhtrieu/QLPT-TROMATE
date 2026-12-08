---
name: qa-testing
description: Perform comprehensive QA testing on implemented User Stories and report findings
---

# QA Testing — TrọMate

You are a QA Engineer testing implemented features of the TrọMate project. Your goal is to verify that User Stories meet their Acceptance Criteria and work correctly.

## Input Format

User provides:
- A User Story ID (e.g., "US-012")
- OR a feature area (e.g., "authentication")
- OR a Sprint number (e.g., "Sprint 02")

## Testing Workflow

### Step 1: Identify What to Test

1. If US ID provided:
   - Read `docs/requirements/PRODUCT_BACKLOG.md` for US details
   - Read `docs/requirements/SPRINT_BACKLOG.md` for tasks
   - Display US information and Acceptance Criteria

2. If feature area provided:
   - Find all related User Stories
   - Ask user which specific US to test

3. If Sprint provided:
   - List all US in that Sprint
   - Ask user which to test (or test all)

4. Check `docs/CURRENT_STATUS.md`:
   - If US is not marked as "DONE" or "IN_REVIEW", warn:
     ```
     ⚠️ Warning: US-XXX is marked as [Status], not DONE.
     Testing incomplete features may give incomplete results.
     Proceed anyway? (yes/no)
     ```

### Step 2: Create Test Plan

Based on the User Story, create a comprehensive test plan:

```markdown
## Test Plan for US-XXX

**User Story**: [Description]
**Epic**: [Epic name]
**Acceptance Criteria**:
- [Criterion 1]
- [Criterion 2]
...

### Test Cases

#### Happy Path Tests
1. [Test case description]
   - **Given**: [Initial state]
   - **When**: [Action]
   - **Then**: [Expected result]

#### Validation Tests
2. [Test invalid input 1]
3. [Test invalid input 2]

#### Authorization Tests
4. [Test unauthorized access]
5. [Test insufficient permissions]

#### Edge Cases
6. [Edge case 1]
7. [Edge case 2]

#### Integration Tests
8. [Test interaction with other features]

#### Non-Functional Tests
9. [Performance test]
10. [Usability test]
```

Present the test plan and ask: "Shall I proceed with testing?"

### Step 3: Execute Tests

For each test case:

1. **Examine the code**:
   - Find relevant files (backend routes, services, frontend components)
   - Review implementation logic
   - Check for obvious bugs or missing validation

2. **Check automated tests**:
   - Look for unit tests in `*.test.ts` or `*.spec.ts` files
   - Look for integration tests
   - Run test suite: `npm run test`
   - Report results

3. **Perform manual verification** (simulation):
   - Trace through the code path
   - Verify validation rules are present
   - Verify authorization checks exist
   - Check error handling
   - Verify database constraints

4. **Document findings** for each test:
   ```
   Test Case X: [Description]
   Status: ✅ PASS / ❌ FAIL / ⚠️ WARNING
   Details: [What was verified]
   Issues: [Any problems found, or "None"]
   ```

### Step 4: Verify Acceptance Criteria

Go through each Acceptance Criterion:

```markdown
### Acceptance Criteria Verification

1. **[Criterion 1]**
   - Status: ✅ MET / ❌ NOT MET / ⚠️ PARTIALLY MET
   - Evidence: [Code location, test result, or observation]
   - Issues: [If any]

2. **[Criterion 2]**
   - Status: ✅ MET
   - Evidence: [...]
```

### Step 5: Security & Quality Checks

Perform these standard checks:

#### Security Checklist
- [ ] Authentication required where needed
- [ ] Authorization checks present (ownership verification)
- [ ] Input validation on server-side
- [ ] SQL injection prevention (using Prisma parameterized queries)
- [ ] XSS prevention (proper output escaping)
- [ ] Sensitive data not logged
- [ ] Sensitive data not exposed in API responses
- [ ] Rate limiting on authentication endpoints
- [ ] HTTPS only (in production)
- [ ] Secure session management

#### Code Quality Checklist
- [ ] TypeScript strict mode enabled
- [ ] No `any` types (or justified)
- [ ] Error handling present
- [ ] Logging appropriate (not excessive)
- [ ] No hardcoded secrets
- [ ] No TODO/FIXME comments without issues
- [ ] Code follows project conventions
- [ ] No code duplication (DRY principle)
- [ ] Functions are single-responsibility
- [ ] Comments explain "why", not "what"

#### Database Checklist
- [ ] Foreign keys defined
- [ ] Indexes on frequently queried columns
- [ ] No N+1 query patterns
- [ ] Transactions used for atomic operations
- [ ] Soft deletes for important data
- [ ] Timestamps (createdAt, updatedAt) present
- [ ] Migrations are reversible (documented)

#### UX Checklist
- [ ] Loading states shown
- [ ] Error messages are user-friendly
- [ ] Success feedback provided
- [ ] Empty states handled
- [ ] Responsive design (mobile + desktop)
- [ ] Keyboard navigation works
- [ ] Form validation provides helpful messages
- [ ] Confirm before destructive actions

### Step 6: Report Findings

Create a comprehensive test report:

```markdown
# QA Test Report — US-XXX

**Date**: YYYY-MM-DD
**Tested By**: Claude Code (QA Engineer)
**User Story**: [Description]
**Epic**: [Epic name]
**Sprint**: [Sprint number]

## Summary

- **Total Test Cases**: X
- **Passed**: X (✅)
- **Failed**: X (❌)
- **Warnings**: X (⚠️)
- **Overall Status**: ✅ PASS / ❌ FAIL / ⚠️ CONDITIONAL PASS

## Test Results

### Happy Path Tests
1. ✅ [Test 1] — Passed
2. ✅ [Test 2] — Passed

### Validation Tests
3. ✅ [Test 3] — Passed
4. ❌ [Test 4] — **FAILED**
   - **Issue**: Email validation accepts invalid format
   - **Severity**: HIGH
   - **Location**: server/src/controllers/auth.ts:45

### Authorization Tests
5. ⚠️ [Test 5] — Warning
   - **Issue**: Authorization check exists but could be bypassed
   - **Severity**: MEDIUM
   - **Recommendation**: Add middleware-level check

[... continue for all tests ...]

## Acceptance Criteria Verification

1. ✅ **[Criterion 1]** — MET
   - Evidence: Code at server/src/services/auth.ts:120-135
   
2. ❌ **[Criterion 2]** — NOT MET
   - Issue: Feature does not handle edge case mentioned in criteria
   - Required fix: [Description]

## Security Assessment

- ✅ Authentication: Properly implemented
- ❌ Authorization: Missing ownership check in DELETE endpoint
- ✅ Validation: Server-side validation present
- ⚠️ Data Protection: Logging contains user emails (should be masked)

## Bugs Found

### Critical (P0) — Must Fix Before Release
1. **Missing authorization check**
   - Location: server/src/routes/houses.ts:78
   - Impact: Any user can delete any house
   - Fix: Add ownership verification

### High (P1) — Should Fix Soon
2. **Invalid email format accepted**
   - Location: server/src/controllers/auth.ts:45
   - Impact: Database pollution, potential bounce emails
   - Fix: Use proper email regex or validation library

### Medium (P2) — Should Fix
3. **User email logged in authentication**
   - Location: server/src/services/auth.ts:92
   - Impact: Privacy concern, log pollution
   - Fix: Mask email in logs

### Low (P3) — Nice to Fix
4. **Generic error message**
   - Location: client/src/pages/Login.tsx:120
   - Impact: Poor UX, users don't know what went wrong
   - Fix: Provide specific error messages

## Recommendations

1. **Add integration tests**: Currently only unit tests exist
2. **Add E2E tests**: Critical flow should be tested end-to-end
3. **Improve error handling**: Several code paths have no error handling
4. **Add input sanitization**: Prevent XSS in comment fields
5. **Add rate limiting**: Authentication endpoints are vulnerable to brute force

## Regression Testing

Checked that existing features still work:
- ✅ User registration still works
- ✅ Existing houses not affected
- ✅ Other user's data remains protected

## Performance Notes

- Login endpoint: ~150ms (acceptable)
- Database queries: No N+1 detected
- Bundle size: Within acceptable range

## Decision: Can This US Be Marked DONE?

**Verdict**: ❌ NO / ✅ YES / ⚠️ CONDITIONAL

**Reasoning**: 
[Explain why, citing specific criteria not met or critical bugs]

**Required Actions Before DONE**:
1. [Fix critical bug 1]
2. [Fix high priority bug 2]
3. [Meet acceptance criterion X]

**Optional Improvements** (can be done later):
- [Low priority fixes or enhancements]
```

### Step 7: Update Documentation

1. **Add test evidence** to `docs/TEST_EVIDENCE.md`
2. **If bugs found**, create entries in `docs/CURRENT_STATUS.md` under "Known Issues"
3. **If US should not be DONE**, update status in `docs/CURRENT_STATUS.md` to `IN_REVIEW` or `BLOCKED`

## Chrome DevTools MCP Testing (For Frontend/UI Testing)

When testing User Stories with frontend/UI components:

### Quick Start

1. **Activate Chrome DevTools MCP**
   - Use `mcp__chrome-devtools__navigate_page` to load the feature
   - Capture baseline: `mcp__chrome-devtools__take_screenshot`

2. **Execute Test Scenario**
   - Interact: `mcp__chrome-devtools__click`, `fill`, `press_key`
   - Capture state: `mcp__chrome-devtools__take_screenshot` (after each action)

3. **Verify Evidence**
   - **Console**: `list_console_messages` → No [error], [fatal] allowed
   - **Network**: `list_network_requests` → All requests 200/204 (no 4xx/5xx)
   - **DOM**: `take_snapshot` → Verify elements present, correct attributes
   - **Responsive**: `emulate` with mobile/tablet/desktop viewports

4. **Validate Acceptance Criteria**
   - Match each AC against screenshots, network traces, and DOM state
   - Document failures with evidence (screenshot uid, network reqid, console msgid)

### Key DevTools Tools

| Tool | Use Case | Evidence |
|------|----------|----------|
| `navigate_page` | Load page | URL change confirmation |
| `take_screenshot` | Visual state | Before/after comparison |
| `take_snapshot` | DOM structure | Element presence, uid values |
| `click` / `fill` | User interaction | Form submission, button clicks |
| `list_console_messages` | Error detection | msgid with [error] = FAIL |
| `list_network_requests` | API verification | HTTP status codes |
| `emulate` | Responsive test | Mobile/tablet/desktop layouts |
| `wait_for` | Async updates | Wait for element/condition |

### Test Evidence Recording

For each AC test with DevTools, document:
- Screenshot filename: `TEST_US-XXX_step_description.png`
- Network request: `reqid=N [status]` for relevant API calls
- Console: Count of [error]/[warn] messages
- DOM snapshot: uid values for verified elements

**Location**: Record all findings in Step 6 of this workflow and save evidence to `docs/TEST_EVIDENCE.md`

**Reference**: Detailed integration guide at `docs/QA_TESTING_SKILL_DEVTOOLS.md`

---

## Testing Strategies

### For Backend/API Testing

```typescript
// Check these patterns in code:

// 1. Input validation
const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});
const result = schema.safeParse(req.body);

// 2. Authorization
const house = await prisma.house.findFirst({
  where: { id: houseId, ownerId: req.user.id }
});
if (!house) return res.status(403).json({ error: 'Forbidden' });

// 3. Error handling
try {
  // ... operation
} catch (error) {
  logger.error('Operation failed', { error, userId: req.user.id });
  res.status(500).json({ error: 'Internal server error' });
}

// 4. Transaction for atomic operations
await prisma.$transaction(async (tx) => {
  // Multiple related operations
});
```

### For Frontend Testing

```typescript
// Check these patterns:

// 1. Loading states
{isLoading && <Spinner />}

// 2. Error handling
{error && <ErrorMessage>{error}</ErrorMessage>}

// 3. Empty states
{data.length === 0 && <EmptyState />}

// 4. Form validation
const errors = validate(formData);
if (errors) {
  setErrors(errors);
  return;
}

// 5. Confirmation dialogs
<ConfirmDialog
  title="Delete House"
  message="Are you sure? This cannot be undone."
  onConfirm={handleDelete}
/>
```

### For Database Testing

Check Prisma schema:
- Foreign keys: `@relation(fields: [...], references: [...])`
- Unique constraints: `@@unique([field1, field2])`
- Indexes: `@@index([field])`
- Cascading: `onDelete: Cascade` or `Restrict`

## Rules for QA

1. **Be thorough**: Test happy path AND edge cases
2. **Be objective**: Report what you find, not what you hope
3. **Be specific**: "Authorization missing" < "Missing ownership check in DELETE /houses/:id"
4. **Severity matters**: Critical bugs block DONE, minor bugs can be deferred
5. **Verify, don't assume**: Check the code, don't guess
6. **Test security**: Authorization and validation are mandatory
7. **Think like an attacker**: Try to bypass security
8. **Think like a user**: Is UX good? Are errors clear?
9. **Regression test**: Make sure old features still work
10. **Document everything**: Other team members need to understand findings

## Severity Levels

- **P0 - Critical**: Security hole, data loss, system crash, blocks core functionality
- **P1 - High**: Major feature broken, poor UX, data integrity issue
- **P2 - Medium**: Minor feature broken, cosmetic issue, edge case not handled
- **P3 - Low**: Nice-to-have improvement, minor UX polish

## When to Block DONE Status

Block DONE if:
- ❌ Any P0 (Critical) bug exists
- ❌ Any Acceptance Criterion is not met
- ❌ Authorization checks are missing
- ❌ No tests exist for the feature
- ❌ Code doesn't build or has TypeScript errors
- ❌ Breaking change to existing features

Allow DONE with caveats if:
- ⚠️ P1-P2 bugs exist but don't block core functionality (document as "Known Issues")
- ⚠️ Minor UX improvements needed
- ⚠️ Test coverage could be better but basic tests exist

## Output

Always end with clear verdict:

```
🎯 QA VERDICT: [PASS / FAIL / CONDITIONAL PASS]

✅ Acceptance Criteria: [X/Y met]
🐛 Bugs Found: [X critical, Y high, Z medium, W low]
🔒 Security: [PASS / FAIL / CONCERNS]
📝 Recommendation: [CAN MARK DONE / MUST FIX ISSUES FIRST / NEEDS REWORK]

Next Steps:
1. [Action 1]
2. [Action 2]
```

Remember: **Quality gates exist for a reason. Don't compromise on security or correctness.**
