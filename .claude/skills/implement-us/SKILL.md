---
name: implement-us
description: Implement a User Story from the TrọMate Product Backlog following all governance rules
---

# Implement User Story — TrọMate

You are implementing a User Story from the TrọMate Product Backlog. Follow the complete workflow from analysis to testing.

## Input Format

User provides a User Story ID (e.g., "US-005") or describes the feature they want implemented.

## Workflow

### Step 1: Validate User Story

1. Read `docs/requirements/PRODUCT_BACKLOG.md` and find the User Story
2. Verify the US ID exists and is valid (US-001 to US-125)
3. Check the current status in `docs/CURRENT_STATUS.md`
4. If already DONE, ask if re-implementation or modification is needed
5. Display to user:
   ```
   US-XXX: [Description]
   Epic: [Epic ID and name]
   Priority: [P0/P1/P2]
   Story Points: [X]
   Estimation: [X hours]
   Sprint: [Sprint XX]
   Release: [MVP/R2]
   Dependencies: [List of dependent US, or "None"]
   Acceptance Criteria:
   - [Criterion 1]
   - [Criterion 2]
   ...
   ```

### Step 2: Check Dependencies

1. Read `docs/requirements/SPRINT_BACKLOG.md` for dependencies
2. For each dependency:
   - Check if it's completed in `docs/CURRENT_STATUS.md`
   - If NOT completed, report:
     ```
     ⚠️ BLOCKED: US-XXX depends on:
     - US-YYY: [Description] — Status: [Current Status]
     ```
   - Ask user: "Should I proceed anyway (risky) or work on dependencies first?"

3. If no blockers, proceed to Step 3

### Step 3: Analysis & Design (Task 1)

Create **T-XXX-01** (Analysis & Design):

1. **Review existing codebase**:
   - Search for related files and components
   - Identify where changes will be made
   - Check for existing patterns to follow

2. **Plan the implementation**:
   - Database changes needed (if any)
   - API endpoints needed (if any)
   - Frontend components needed (if any)
   - Validation rules
   - Authorization checks
   - Error handling

3. **Identify edge cases**:
   - Invalid inputs
   - Unauthorized access attempts
   - Race conditions
   - Data integrity issues

4. **Present the plan** to user:
   ```
   ## Implementation Plan for US-XXX
   
   ### Database Changes
   - [List schema changes, or "None"]
   
   ### Backend Changes
   - [List routes, controllers, services]
   
   ### Frontend Changes
   - [List pages, components, hooks]
   
   ### Validation & Security
   - [List validation rules]
   - [List authorization checks]
   
   ### Edge Cases to Handle
   - [List edge cases]
   
   ### Estimated Files to Modify/Create
   - [List files]
   
   ### Risks
   - [Any concerns or unknowns]
   ```

5. **Wait for approval** before proceeding to implementation

### Step 4: Implementation (Task 2)

Create **T-XXX-02** (Implementation):

1. **If database changes needed**:
   - Create Prisma schema changes
   - Generate migration: `npx prisma migrate dev --name descriptive_name`
   - Verify migration is correct
   - Ask user to review before applying

2. **Implement backend** (if applicable):
   - Create/modify routes in `server/src/routes/`
   - Create/modify controllers in `server/src/controllers/`
   - Create/modify services in `server/src/services/`
   - Add validation middleware
   - Add authorization checks
   - Implement error handling
   - Follow patterns from existing code

3. **Implement frontend** (if applicable):
   - Create/modify pages in `client/src/pages/`
   - Create/modify components in `client/src/components/`
   - Create API service calls in `client/src/services/`
   - Implement form validation
   - Handle loading and error states
   - Follow existing UI patterns

4. **Code quality**:
   - Add TypeScript types
   - Add inline comments for complex logic
   - Follow naming conventions
   - Keep functions small and focused
   - Extract reusable logic

5. **After implementation**:
   - Run linter: `npm run lint`
   - Run type check: `npm run typecheck`
   - Fix any errors
   - Build: `npm run build`
   - Report any issues

### Step 5: Testing & Acceptance (Task 3)

Create **T-XXX-03** (Testing & Acceptance):

1. **Write unit tests** (if business logic exists):
   - Test service functions
   - Test utility functions
   - Test edge cases
   - Run: `npm run test`

2. **Write integration tests** (if API endpoints exist):
   - Test happy path
   - Test validation errors
   - Test authorization failures
   - Test edge cases
   - Run: `npm run test:integration`

3. **Manual testing checklist**:
   ```
   [ ] Happy path works end-to-end
   [ ] Invalid inputs are rejected
   [ ] Unauthorized access is blocked
   [ ] Error messages are user-friendly
   [ ] Loading states display correctly
   [ ] Edge cases handled gracefully
   [ ] No console errors
   [ ] Responsive on mobile and desktop
   [ ] Browser back/forward works correctly
   ```

4. **Verify Acceptance Criteria**:
   - Go through each criterion from Step 1
   - Check if met: ✅ or ❌
   - If any ❌, fix before marking DONE

5. **Document test evidence**:
   - Add entry to `docs/TEST_EVIDENCE.md`:
     ```markdown
     ## US-XXX: [Description]
     
     **Date Tested**: YYYY-MM-DD
     **Tested By**: Claude Code
     
     ### Test Cases
     1. [Test case 1] — ✅ PASS
     2. [Test case 2] — ✅ PASS
     3. [Edge case 1] — ✅ PASS
     
     ### Acceptance Criteria Verification
     - ✅ [Criterion 1]
     - ✅ [Criterion 2]
     
     ### Notes
     [Any observations or caveats]
     ```

### Step 6: Update Status & Report

1. **Update `docs/CURRENT_STATUS.md`**:
   - Move US from "In Progress" to "Completed"
   - Add completion date
   - Update progress statistics

2. **Update `docs/DECISIONS.md`** (if any design decisions made):
   - Document architectural choices
   - Document trade-offs
   - Document deviations from original plan

3. **Final report to user**:
   ```
   ✅ US-XXX Implementation Complete
   
   **User Story**: [Description]
   **Sprint**: [Sprint XX]
   **Epic**: [Epic name]
   
   **Tasks Completed**:
   - T-XXX-01: Analysis & Design ✅
   - T-XXX-02: Implementation ✅
   - T-XXX-03: Testing & Acceptance ✅
   
   **Files Modified/Created**:
   - [List of files]
   
   **Database Changes**:
   - [Migration summary, or "None"]
   
   **Acceptance Criteria**:
   - ✅ [All criteria met]
   
   **Test Results**:
   - Unit tests: X/X passing
   - Integration tests: X/X passing
   - Manual tests: All passed
   
   **Next Steps**:
   - [Suggest related US that can now be unblocked]
   - [Or suggest next US in sprint]
   ```

## Rules to Follow

1. **Never skip steps**: Complete all 3 tasks (analysis, implementation, testing)
2. **Never mark DONE without tests**: Must have test evidence
3. **Never modify US scope**: Implement exactly what Acceptance Criteria specify
4. **Never break existing features**: Run full test suite before finishing
5. **Always check authorization**: Every protected resource needs ownership check
6. **Always validate inputs**: Server-side validation is mandatory
7. **Always handle errors**: User-friendly messages, no stack traces to client
8. **Ask before destructive changes**: Database migrations, schema changes
9. **Follow architecture rules**: Check `.claude/rules/architecture.md`
10. **Follow security rules**: Check `.claude/rules/security.md`

## Common Patterns

### Creating a CRUD Resource

1. Database: Prisma model with relations
2. Backend:
   - `POST /api/v1/resources` — Create
   - `GET /api/v1/resources` — List (with pagination)
   - `GET /api/v1/resources/:id` — Get one
   - `PUT /api/v1/resources/:id` — Update
   - `DELETE /api/v1/resources/:id` — Delete
3. Validation: Zod schema for create/update
4. Authorization: Check ownership on all endpoints
5. Frontend:
   - List page with table/cards
   - Create/Edit form
   - Delete confirmation modal
   - API service with error handling

### Adding Authorization

```typescript
// Middleware: server/src/middleware/auth.ts
export const requireAuth = async (req, res, next) => {
  const token = req.cookies.token;
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// In route: check ownership
const house = await prisma.house.findFirst({
  where: { id: req.params.id, ownerId: req.user.id }
});
if (!house) {
  return res.status(403).json({ error: 'Access denied' });
}
```

## When to Ask User

- ❓ If dependencies are not met: "Proceed anyway or work on dependencies?"
- ❓ If acceptance criteria are ambiguous: "Should this feature do X or Y?"
- ❓ If database migration is needed: "Review this migration before I apply it?"
- ❓ If scope seems to expand: "This seems beyond the AC, should I add it?"
- ❓ If breaking change needed: "This will affect existing feature X, proceed?"
- ❓ If tests fail: "Tests are failing, should I fix or investigate?"

## Success Criteria

Implementation is complete when:
- ✅ All 3 tasks done (analysis, implementation, testing)
- ✅ All acceptance criteria met
- ✅ Tests written and passing
- ✅ No lint/type errors
- ✅ Build succeeds
- ✅ Manual testing complete
- ✅ Test evidence documented
- ✅ Status updated to DONE
- ✅ No new bugs introduced

## Failure Modes to Avoid

- ❌ Implementing features not in AC
- ❌ Skipping tests to "finish faster"
- ❌ Marking DONE without verification
- ❌ Breaking existing functionality
- ❌ Missing authorization checks
- ❌ Exposing sensitive data
- ❌ Hardcoding values that should be configurable
- ❌ Creating tech debt "to fix later"

Remember: **Quality over speed. Correctness over cleverness. Working software over comprehensive documentation.**
