# TrọMate — Test Evidence

**Project**: PropTech All-in-One (TrọMate)
**Purpose**: Record test results and evidence for User Story completion

---

## Overview

This document records test evidence for completed User Stories. Each US must have documented test results before being marked as DONE.

**Testing Standards**:
- Unit tests for business logic
- Integration tests for API endpoints
- E2E tests for critical user flows
- Manual testing for UI/UX
- Security testing for authorization and validation

---

## Test Evidence Log

### US-001: Ghi nhận persona của 4 nhóm người dùng

**Date Tested**: Prior to project setup
**Tested By**: Project Team
**Status**: ✅ DONE

#### Test Cases
1. **Persona documentation exists**
   - Expected: Document with 4 personas (Landlord, CTV, Seeker, Tenant)
   - Actual: ✅ Documented in Master Plan
   - Result: ✅ PASS

2. **Each persona has goals and pain points**
   - Expected: Clear goals and problems for each persona
   - Actual: ✅ Defined in requirements
   - Result: ✅ PASS

#### Acceptance Criteria Verification
- ✅ Có persona Landlord/CTV/Seeker/Tenant
- ✅ Mỗi persona có mục tiêu và vấn đề cụ thể

#### Notes
Documentation-only user story. No code implementation required.

---

### US-002: Quản lý phạm vi MVP và tính năng mở rộng

**Date Tested**: Prior to project setup
**Tested By**: Project Team
**Status**: ✅ DONE

#### Test Cases
1. **MVP scope defined**
   - Expected: Clear list of MVP features (E01-E10)
   - Actual: ✅ Documented in Product Backlog
   - Result: ✅ PASS

2. **R2 scope defined**
   - Expected: Clear list of R2 features (E11-E12)
   - Actual: ✅ Documented in Product Backlog
   - Result: ✅ PASS

3. **Scope change tracking**
   - Expected: Process for managing scope changes
   - Actual: ✅ DECISIONS.md for tracking changes
   - Result: ✅ PASS

#### Acceptance Criteria Verification
- ✅ Danh sách MVP/R2/R3 được duyệt
- ✅ Thay đổi phạm vi có lý do và lịch sử

#### Notes
Documentation and governance user story. Process established in CLAUDE.md and backlog rules.

---

## Test Evidence Template

Use this template for documenting test evidence:

```markdown
### US-XXX: [User Story Description]

**Date Tested**: YYYY-MM-DD
**Tested By**: [Name/Role]
**Status**: ✅ DONE / ⚠️ IN REVIEW / ❌ FAILED

#### Test Cases

##### 1. [Test Case Name]
- **Type**: Happy Path / Validation / Authorization / Edge Case / Performance
- **Steps**:
  1. [Step 1]
  2. [Step 2]
  3. [Step 3]
- **Expected**: [Expected result]
- **Actual**: [Actual result]
- **Result**: ✅ PASS / ❌ FAIL
- **Evidence**: [Screenshot URL, log output, test report link]

##### 2. [Next Test Case]
[...]

#### Automated Tests

**Unit Tests**:
- File: `path/to/test.spec.ts`
- Tests run: X
- Tests passed: X
- Coverage: X%
- Command: `npm run test:unit`
- Output: [Link to test report or paste relevant output]

**Integration Tests**:
- File: `path/to/integration.test.ts`
- Tests run: X
- Tests passed: X
- Command: `npm run test:integration`
- Output: [Link to test report]

**E2E Tests**:
- File: `path/to/e2e.spec.ts`
- Tests run: X
- Tests passed: X
- Command: `npm run test:e2e`
- Output: [Link to test report]

#### Acceptance Criteria Verification

- ✅ [Criterion 1] — Met
  - Evidence: [How verified]
- ✅ [Criterion 2] — Met
  - Evidence: [How verified]
- ❌ [Criterion 3] — Not Met
  - Issue: [What's wrong]
  - Action: [What needs to be done]

#### Security Testing

- ✅ Authentication required: Tested unauthorized access returns 401
- ✅ Authorization enforced: Tested access to other user's resources returns 403
- ✅ Input validation: Tested invalid inputs are rejected with clear errors
- ✅ SQL injection: Tested with malicious inputs, queries are parameterized
- ⚠️ [Any security concerns]

#### Performance Testing

- API response time: Xms (target: <500ms)
- Database queries: X queries, Xms total
- N+1 queries: None detected
- Memory usage: Within acceptable limits

#### Bugs Found

##### Bug #1: [Bug Title]
- **Severity**: P0 (Critical) / P1 (High) / P2 (Medium) / P3 (Low)
- **Description**: [What's wrong]
- **Reproduction**: [Steps to reproduce]
- **Status**: Open / Fixed / Deferred
- **Fix**: [What was done to fix it]

#### Notes

[Any additional observations, caveats, or recommendations]

#### Verdict

**Can mark as DONE?**: ✅ YES / ❌ NO / ⚠️ CONDITIONAL

**Reasoning**: [Why this verdict]

**Required Actions** (if not DONE):
1. [Action 1]
2. [Action 2]
```

---

## Testing Guidelines

### When to Add Test Evidence

Add test evidence:
- ✅ After implementing any User Story
- ✅ After fixing any bug
- ✅ After significant refactoring
- ✅ Before marking US as DONE

### What to Include

Minimum test evidence for a US:
- ✅ Automated tests (unit/integration/e2e as appropriate)
- ✅ Manual test cases covering happy path and edge cases
- ✅ Security testing (authorization, validation)
- ✅ Acceptance criteria verification
- ✅ Bug list (if any found and fixed)
- ✅ Verdict on DONE status

### Test Types by US Type

**Backend US (API, Services)**:
- Unit tests for business logic
- Integration tests for API endpoints
- Security tests for authorization
- Performance tests for database queries

**Frontend US (UI, Components)**:
- Component tests
- Integration tests for user flows
- Manual testing for UX and responsive design
- Accessibility testing

**Full-Stack US (End-to-end features)**:
- E2E tests covering complete user journey
- Integration tests for API + UI
- Manual testing for user experience

**Infrastructure US (Setup, CI/CD)**:
- Verification that tools work
- Documentation of setup process
- Test that build/deploy succeeds

---

## Test Status Summary

| Status | Count | %  |
|--------|-------|-----|
| ✅ Tested and Passed | 2 | 100% |
| ⚠️ Tested with Issues | 0 | 0% |
| ❌ Tested and Failed | 0 | 0% |
| 🔍 Testing in Progress | 0 | 0% |
| ⏳ Not Yet Tested | 123 | - |

**Total Completed US**: 2/125
**Test Coverage**: 100% of completed US have test evidence

---

## Quality Metrics

### Test Coverage (Code)
- **Target**: > 70% for business logic
- **Current**: N/A (no code yet)

### Test Pass Rate
- **Target**: 100% before marking DONE
- **Current**: 100% (2/2 US passed)

### Critical Bugs
- **Open**: 0
- **Closed**: 0

### Test Automation
- **Target**: All critical flows automated
- **Current**: N/A (no code yet)

---

## References

- **Current Status**: `docs/CURRENT_STATUS.md`
- **Product Backlog**: `docs/requirements/PRODUCT_BACKLOG.md`
- **Sprint Backlog**: `docs/requirements/SPRINT_BACKLOG.md`
- **QA Testing Skill**: `.claude/skills/qa-testing/SKILL.md`
