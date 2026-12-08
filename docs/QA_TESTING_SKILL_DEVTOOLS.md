# Chrome DevTools MCP for qa-testing Skill — TrọMate

## Overview

This document explains how to use Chrome DevTools MCP within the `qa-testing` skill to perform comprehensive QA testing on implemented User Stories and report findings according to `docs/TEST_EVIDENCE.md`.

## Skill Purpose

The `qa-testing` skill performs comprehensive QA testing on implemented User Stories and reports findings. It now has access to Chrome DevTools MCP for real browser testing.

## Integration Points

### Before qa-testing Starts

Preconditions (must all be true):
1. ✅ User Story is in SPRINT_BACKLOG and assigned to current Sprint
2. ✅ User Story implementation is complete (code committed)
3. ✅ Build succeeded with no errors
4. ✅ Database migrations applied (if any)
5. ✅ Feature is accessible in development environment

### Core QA Testing Workflow

```
Phase 1: PREPARE
  ├─ Read User Story from Product Backlog
  ├─ Identify all Acceptance Criteria
  ├─ List test scenarios (happy path + edge cases)
  ├─ Launch application in browser
  └─ Verify baseline (page loads, no console errors)

Phase 2: TEST
  ├─ Execute each test scenario
  ├─ Capture evidence (screenshots, network traces)
  ├─ Verify acceptance criteria with DevTools
  ├─ Check for regressions in related features
  └─ Document findings per criterion

Phase 3: REPORT
  ├─ Summarize PASS/FAIL results
  ├─ Attach evidence (screenshots, logs)
  ├─ Record test metadata (date, duration, tester)
  ├─ Update TEST_EVIDENCE.md
  └─ Report blocking issues
```

## Chrome DevTools MCP Testing Techniques

### Technique 1: Visual Verification

**Use Case**: Verify UI renders correctly, layout is responsive

```
Step 1: Take baseline screenshot
  mcp__chrome-devtools__take_screenshot()
  → Captures current viewport

Step 2: Perform action (click button, navigate)
  mcp__chrome-devtools__click(uid)

Step 3: Take result screenshot
  mcp__chrome-devtools__take_screenshot()

Step 4: Compare visually
  → Verify button changed state
  → Verify error message appeared
  → Verify data displayed correctly
```

**Evidence**: Side-by-side screenshots showing before/after state

---

### Technique 2: Console Health Check

**Use Case**: Verify no JavaScript errors, warnings acceptable

```
Step 1: Check console messages
  mcp__chrome-devtools__list_console_messages()

Step 2: Analyze results
  → msgid=1 [error] "Cannot read properties..." → FAIL
  → msgid=2 [warn] "Deprecated API..." → PASS (warning OK)
  → msgid=3 [info] "Page loaded" → PASS (info OK)
```

**Result**: 
- ✅ PASS if no [error] or [fatal]
- ⚠️ WARN if warnings present but not blocking
- ❌ FAIL if [error] present

---

### Technique 3: Network Call Verification

**Use Case**: Verify API calls succeed, check response status

```
Step 1: Monitor network requests
  mcp__chrome-devtools__list_network_requests()

Step 2: Find relevant request (e.g., POST /api/v1/contracts)
  reqid=5 POST https://app.example.com/api/v1/contracts [201]
  → Status 201 (Created) ✅ PASS

Step 3: Verify no failed requests
  reqid=8 GET https://cdn.example.com/image.png [404]
  → Status 404 (Not Found) ❌ FAIL

Step 4: Check request count is reasonable
  → Should match expected API calls for this scenario
  → Excess requests may indicate N+1 queries
```

**Result**: 
- ✅ PASS if all requests 200/201/204
- ❌ FAIL if any 4xx/5xx errors

---

### Technique 4: DOM State Verification

**Use Case**: Verify page structure, element presence, data values

```
Step 1: Extract DOM snapshot
  mcp__chrome-devtools__take_snapshot()
  → Returns accessibility tree with all elements

Step 2: Verify expected elements present
  Searching snapshot for uid with text "Activate Contract"
  → Found uid=1_245 heading "Contract Detail"
  → ✅ PASS

Step 3: Verify element attributes
  uid=1_156 input with @value="2500000"
  → ✅ PASS (rental amount correct)

Step 4: Verify disabled/enabled states
  uid=1_200 button @disabled
  → ✅ PASS (submit button disabled until form complete)
```

**Result**: 
- ✅ PASS if all expected elements present with correct attributes
- ❌ FAIL if elements missing or incorrect state

---

### Technique 5: Form Interaction Testing

**Use Case**: Test form submission, input validation, error handling

```
Step 1: Navigate to form page
  mcp__chrome-devtools__navigate_page(pageId, formUrl)

Step 2: Test required field validation
  mcp__chrome-devtools__click(submitButton)
  mcp__chrome-devtools__take_screenshot()
  → Verify error message "Name is required"
  → ✅ PASS

Step 3: Fill form fields
  mcp__chrome-devtools__fill(nameInput, "Nguyen Van A")
  mcp__chrome-devtools__fill(priceInput, "2500000")
  mcp__chrome-devtools__fill(areaInput, "25")

Step 4: Submit form
  mcp__chrome-devtools__click(submitButton)

Step 5: Verify success
  mcp__chrome-devtools__wait_for("[data-status='DRAFT']", timeout=3000)
  mcp__chrome-devtools__take_screenshot()
  → Verify success message shown
  → ✅ PASS
```

**Result**: 
- ✅ PASS if validation works, form submits, success shown
- ❌ FAIL if validation missing or error not handled

---

### Technique 6: Responsive Design Testing

**Use Case**: Verify layout works on mobile, tablet, desktop

```
Step 1: Set mobile viewport
  mcp__chrome-devtools__emulate(pageId, {
    viewport: "375x667x1,mobile,touch"
  })

Step 2: Take screenshot
  mcp__chrome-devtools__take_screenshot()

Step 3: Verify layout
  → No horizontal scroll ✅
  → Content readable ✅
  → Buttons touchable ✅
  → ✅ PASS mobile

Step 4: Set tablet viewport
  mcp__chrome-devtools__emulate(pageId, {
    viewport: "768x1024x1,mobile,touch"
  })
  → Repeat verification

Step 5: Set desktop viewport
  mcp__chrome-devtools__emulate(pageId, {
    viewport: "1920x1080x1"
  })
  → Repeat verification
```

**Result**: 
- ✅ PASS if readable on all viewports
- ⚠️ WARN if minor layout issues
- ❌ FAIL if unusable on any viewport

---

## Acceptance Criteria Verification Template

For each User Story, create test cases like this:

```
US-043: Activate Contract & Update Room Status

Acceptance Criterion 1:
  "Only one ACTIVE contract per room at any time"
  
  Test: Try to activate 2nd contract on same room
  Steps:
    1. navigate_page → contract1 (DRAFT)
    2. click(activateButton)
    3. wait_for("[data-status='ACTIVE']")
    4. navigate_page → contract2 (DRAFT, same room)
    5. click(activateButton)
    6. list_network_requests()
       → Find POST /api/v1/contracts/X/activate [400]
       → Response: "Room already has active contract"
  
  Result: ✅ PASS (system prevents duplicate active contracts)

---

Acceptance Criterion 2:
  "Room status updates atomically when contract activated"
  
  Test: Verify room status changes with contract
  Steps:
    1. navigate_page → room-detail (status: VACANT)
    2. take_snapshot() → uid_123 @data-status="VACANT"
    3. activate contract for this room
    4. wait_for("[data-status='OCCUPIED']", timeout=5000)
    5. take_screenshot() → verify room shows OCCUPIED
  
  Result: ✅ PASS (room status updated within 5 seconds)
```

---

## Test Evidence Recording

For each User Story tested, record in `docs/TEST_EVIDENCE.md`:

```markdown
## US-043: Kích hoạt hợp đồng và cập nhật phòng

**Test Date**: 2026-12-08  
**Test Duration**: 15 minutes  
**Tester**: qa-testing skill (automated)  
**Environment**: Development

### Acceptance Criteria Verification

| Criterion | Test Scenario | Evidence | Result |
|-----------|---------------|----------|--------|
| No overlapping ACTIVE contracts | Try activate 2nd contract | Network 400, error message | ✅ PASS |
| Room status updates atomically | Activate → verify OCCUPIED | Screenshot before/after | ✅ PASS |
| Transaction consistency | Check DB state | Console clean, no errors | ✅ PASS |

### Technical Evidence

**Screenshots**:
- TEST_US-043_before_activation.png
- TEST_US-043_after_activation.png
- TEST_US-043_error_duplicate_contract.png

**Network Trace**:
- TRACE_US-043_20261208.json (all requests 200/400 as expected)

**Console State**:
- msgid count: 2 (both warnings, no errors)
- Sample: "[warn] Deprecated property accessed" (acceptable)

**Test Duration**: 15 minutes

### Result: PASS ✅

All acceptance criteria met, no blocking issues found.
```

---

## Checklist for qa-testing Skill

Before marking a User Story as PASSED:

```
Pre-Test Checklist:
  [ ] User Story ID confirmed in backlog
  [ ] All Acceptance Criteria listed
  [ ] Development environment ready
  [ ] Application builds successfully
  [ ] Database is clean/migrated

During Test:
  [ ] Execute happy path scenario
  [ ] Execute edge case scenarios
  [ ] Verify all AC with DevTools evidence
  [ ] No console errors found
  [ ] All API calls return 2xx status
  [ ] Visual appearance correct (screenshots)
  [ ] Responsive design OK (mobile, tablet, desktop)
  [ ] Form validation working
  [ ] No data loss or inconsistency

Documentation:
  [ ] Screenshot evidence captured
  [ ] Network trace collected
  [ ] Console state verified
  [ ] Test results recorded in TEST_EVIDENCE.md
  [ ] Blocking issues reported in DECISIONS.md
  [ ] Test duration logged

Final Verdict:
  [ ] All AC marked PASS
  [ ] No P0/P1 blocking issues
  [ ] Related features regression tested
  [ ] Ready to mark User Story as DONE
```

---

## DevTools MCP Tool Quick Reference

### Quick Command Summary

| Goal | Tool | Example |
|------|------|---------|
| Load page | navigate_page | `navigate_page(1, "https://...")` |
| Capture visuals | take_screenshot | `take_screenshot()` |
| Extract structure | take_snapshot | `take_snapshot()` |
| Interact | click / fill | `click(uid)` / `fill(uid, "text")` |
| Check errors | list_console_messages | `list_console_messages()` |
| Check API | list_network_requests | `list_network_requests()` |
| Wait for update | wait_for | `wait_for(selector, timeout=5000)` |
| Test responsive | emulate | `emulate({viewport: "375x667x1,mobile"})` |
| Run JS | evaluate_script | `evaluate_script("() => ...")` |

### Common Error Patterns

```
❌ FAIL Pattern 1: Console Error
  → msgid=1 [error] "Cannot read properties of undefined"
  → Action: Report bug, mark US as BLOCKED

❌ FAIL Pattern 2: Network 500
  → reqid=5 POST /api/v1/contracts [500]
  → Action: Check backend logs, mark US as BLOCKED

❌ FAIL Pattern 3: Element Missing
  → Expected uid for "Save Button" not found in snapshot
  → Action: Verify feature implemented, may be hidden by CSS

⚠️ WARN Pattern: Console Warning (Acceptable)
  → msgid=2 [warn] "Deprecated API used in library"
  → Action: Document, continue testing (not blocking)
```

---

## Regression Testing

After testing the new feature, verify related features still work:

```
If testing Contract Activation (US-043), also verify:
  ✅ Room listing still shows correct status
  ✅ Tenant dashboard shows active contracts
  ✅ Invoice generation still works
  ✅ Payment system still responds
```

**Tool**: Use same techniques (take_screenshot, list_network_requests, etc.)

---

## References

- **Master Plan**: `docs/requirements/MASTER_PLAN.md`
- **Product Backlog**: `docs/requirements/PRODUCT_BACKLOG.md`
- **Definition of Done**: `CLAUDE.md` section 7
- **Test Evidence**: `docs/TEST_EVIDENCE.md`
- **QA DevTools Integration**: `docs/QA_DEVTOOLS_INTEGRATION.md`
- **Chrome DevTools Docs**: https://developer.chrome.com/docs/devtools

---

**Last Updated**: 2026-12-08  
**Integration Version**: 1.0  
**Status**: Ready for use  

**TL;DR**:  
Use Chrome DevTools MCP to capture screenshots, verify DOM, check network calls, and validate console state. Document all findings in TEST_EVIDENCE.md. Only mark US as DONE when all AC verified with evidence.
