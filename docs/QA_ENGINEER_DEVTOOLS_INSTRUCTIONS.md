# Chrome DevTools MCP Agent Instructions — qa-engineer

## For the qa-engineer Agent

This document provides instructions for the `qa-engineer` agent to effectively use Chrome DevTools MCP when testing TrọMate User Stories.

### Context

- **Agent Role**: Thoroughly test features and verify acceptance criteria are met
- **Available Tools**: All tools including Chrome DevTools MCP
- **Constraint**: No source code modifications, database direct access, or Product Backlog changes

### When to Use Chrome DevTools MCP

Activate Chrome DevTools MCP testing when:

1. **User Story involves web UI** (forms, buttons, navigation, layout)
2. **Acceptance Criteria mention visual or interactive behavior**
3. **Testing requires browser-specific behavior** (responsive design, console state)
4. **Need to verify network communication** (API call success, payload validation)
5. **DOM state must be verified** (element presence, attributes, text content)

### Workflow for qa-engineer

#### Phase 1: Preparation

```
1. Read the User Story from Product Backlog
2. Identify Acceptance Criteria
3. List all test scenarios (happy path + edge cases)
4. Determine which scenarios need DevTools (visual, interactive)
5. Set up test environment (launch page, verify baseline)
```

#### Phase 2: Visual & Network Testing

```
Step A: Navigate to Feature
  - mcp__chrome-devtools__navigate_page(pageId, url)
  - mcp__chrome-devtools__take_screenshot() [baseline]
  - mcp__chrome-devtools__list_console_messages() [check for errors]

Step B: Interact with UI
  - mcp__chrome-devtools__click(pageId, uid) [click button/link]
  - mcp__chrome-devtools__fill(pageId, uid, text) [enter form data]
  - mcp__chrome-devtools__take_screenshot() [capture result]

Step C: Verify State & Network
  - mcp__chrome-devtools__take_snapshot() [extract DOM]
  - mcp__chrome-devtools__list_network_requests() [check API calls]
  - mcp__chrome-devtools__wait_for(pageId, condition) [async updates]

Step D: Document Results
  - Screenshot evidence
  - Console state (clean or warnings)
  - Network trace (all requests 200 OK)
  - DOM validation (elements present, correct data)
```

#### Phase 3: Verdict

**PASS Criteria**:
- ✅ All acceptance criteria satisfied
- ✅ No console [error] or [fatal] messages
- ✅ All network requests return 200/204 (no 4xx/5xx)
- ✅ DOM state matches expected (via snapshot)
- ✅ Visual appearance correct (via screenshot)

**FAIL Criteria**:
- ❌ Any acceptance criterion not met
- ❌ Console errors present
- ❌ Network failures (broken API calls)
- ❌ DOM missing expected elements
- ❌ Visual regression

### DevTools MCP Command Reference

#### Navigation & Snapshots

```typescript
// Open page
mcp__chrome-devtools__navigate_page({
  pageId: 1,
  url: "https://app.example.com/contracts/123"
})

// Capture visual state
mcp__chrome-devtools__take_screenshot({ pageId: 1 })

// Extract DOM structure
mcp__chrome-devtools__take_snapshot({ pageId: 1 })
```

#### User Interactions

```typescript
// Click element (use uid from snapshot)
mcp__chrome-devtools__click({
  pageId: 1,
  uid: "1_245" // from take_snapshot result
})

// Fill form input
mcp__chrome-devtools__fill({
  pageId: 1,
  uid: "1_156",
  text: "2500000" // rental price
})

// Type into focused field
mcp__chrome-devtools__type_text({
  pageId: 1,
  text: "user@example.com"
})

// Press key
mcp__chrome-devtools__press_key({
  pageId: 1,
  key: "Enter"
})
```

#### Monitoring & Verification

```typescript
// Check console for errors
mcp__chrome-devtools__list_console_messages({ pageId: 1 })
// Returns: msgid=1 [error] "Cannot read properties"
// Action: FAIL test, document error

// Check network requests
mcp__chrome-devtools__list_network_requests({ pageId: 1 })
// Returns: reqid=5 POST /api/v1/contracts [200]
// Action: PASS, verify payload structure

// Wait for async updates
mcp__chrome-devtools__wait_for({
  pageId: 1,
  selector: "[data-status='ACTIVE']",
  timeout: 5000
})
// Action: Verify element appears within 5 seconds
```

#### Advanced Testing

```typescript
// Test responsive design
mcp__chrome-devtools__emulate({
  pageId: 1,
  viewport: "375x667x1,mobile,touch"
})
// Then take_screenshot to verify mobile layout

// Execute custom JS (extract computed value)
mcp__chrome-devtools__evaluate_script({
  pageId: 1,
  function: "() => document.querySelector('[data-price]').textContent"
})
// Returns computed value from page

// Performance profiling
mcp__chrome-devtools__performance_start_trace({ pageId: 1 })
// ... interact with page ...
mcp__chrome-devtools__performance_stop_trace({ pageId: 1 })
// Returns trace data (FCP, LCP, etc.)
```

### Test Evidence Documentation

After each test, record:

**Location**: `docs/TEST_EVIDENCE.md`

**Format**:
```markdown
### US-XXX: [User Story Title]

**Test Date**: 2026-12-08
**Tester**: qa-engineer (automated)
**Test Scenario**: [Description]

**Acceptance Criteria**:
- [ ] Criterion 1: Screenshot shows button enabled → PASS
- [ ] Criterion 2: Form accepts valid input → PASS
- [ ] Criterion 3: Network call succeeds → PASS
- [ ] Criterion 4: Data persists in DB → PASS

**Evidence**:
- Screenshot: TEST_US-043_step1.png
- Network trace: TRACE_US-043_20261208.json
- Console: Clean (0 errors)

**Result**: PASS ✅
```

---

## Security & Authorization Rules

**Before Testing Any Feature**:

1. ✅ Verify US is in Product Backlog (US-001 to US-125)
2. ✅ Confirm Acceptance Criteria are clear
3. ✅ Check Sprint assignment (is it assigned to current sprint?)
4. ✅ Verify dependencies are met (required US completed first)

**During Testing**:

1. ✅ Use fake/test data only (no real CCCD, phone, email)
2. ✅ Test in development environment
3. ✅ Verify authentication before accessing protected features
4. ✅ Check RBAC enforcement (can user X access resource Y?)

**After Testing**:

1. ✅ Document all findings (pass/fail with evidence)
2. ✅ Report any bugs found in DECISIONS.md or console
3. ✅ Verify test did not leave data in inconsistent state
4. ✅ Clean up test data if needed

---

## Common Test Scenarios

### Scenario 1: Form Submission (Contract Creation)

```
1. navigate_page → contracts/create
2. take_screenshot (baseline)
3. fill(rentAmount, "2500000")
4. fill(tenantName, "Nguyen Van A")
5. click(submitButton)
6. wait_for("[data-status='DRAFT']")
7. take_screenshot (verify confirmation)
8. list_network_requests (verify POST returned 201)
9. take_snapshot (verify new contract in DOM)
→ PASS if all requests 201, DOM shows contract
```

### Scenario 2: Authorization Check (Tenant Access)

```
1. navigate_page → contracts/123 (owned by other user)
2. list_network_requests (verify request returns 403)
3. take_snapshot (verify "Access Denied" message)
→ PASS if 403 returned, error message shown
```

### Scenario 3: Responsive Design (Mobile)

```
1. navigate_page → house-listings
2. emulate(viewport="375x667x1,mobile,touch")
3. take_screenshot (verify layout stacks vertically)
4. click(filterButton)
5. take_snapshot (verify filters open in sidebar)
→ PASS if layout readable on mobile, no horizontal scroll
```

### Scenario 4: Real-Time Update (Socket.io)

```
1. navigate_page → contract-detail
2. take_snapshot (note current status = DRAFT)
3. [In another session: activate contract via API]
4. wait_for("[data-status='ACTIVE']", timeout=3000)
5. take_screenshot (verify status changed)
→ PASS if status updated within 3 seconds (real-time)
```

---

## Troubleshooting Guide

| Problem | Likely Cause | Remedy |
|---------|--------------|--------|
| Screenshot is blank | Page not loaded | Add wait_for before screenshot |
| Click has no effect | Wrong uid or element hidden | Extract fresh snapshot, verify uid |
| Network request 403 | Authorization failed | Check user has required role |
| Console error appears | Feature bug | Mark as BLOCKED, file bug in DECISIONS.md |
| Network 500 error | Backend crash | Check backend logs, mark as BLOCKED |

---

## References for qa-engineer

- **Chrome DevTools Docs**: https://developer.chrome.com/docs/devtools
- **Master Plan**: `docs/requirements/MASTER_PLAN.md`
- **Product Backlog**: `docs/requirements/PRODUCT_BACKLOG.md`
- **Sprint Backlog**: `docs/requirements/SPRINT_BACKLOG.md`
- **CLAUDE.md**: Project governance rules
- **Definition of Done**: CLAUDE.md section 7
- **QA DevTools Integration Guide**: `docs/QA_DEVTOOLS_INTEGRATION.md`

---

**Last Updated**: 2026-12-08  
**Version**: 1.0  
**Integration Status**: Ready for use  

**Key Takeaway**:  
Chrome DevTools MCP enables automated, evidence-based QA testing without source code changes. Use it to verify every Acceptance Criterion before marking US as DONE.
