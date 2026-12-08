# Chrome DevTools MCP Integration Guide — TrọMate QA

## Overview

Chrome DevTools MCP (Model Context Protocol) is now connected and can be used to automate browser testing, performance analysis, and DOM inspection for QA activities.

## Integration Points

### 1. For `qa-testing` Skill

The `qa-testing` skill can leverage Chrome DevTools MCP for:

- **Visual Testing**: Screenshot capture of pages at different viewport sizes
- **Console Validation**: Verify no console errors (P0 blocking) or warnings
- **Network Analysis**: Check for failed requests, slow resources, or missing assets
- **DOM Inspection**: Validate page structure matches requirements (accessibility tree)
- **Form Testing**: Fill forms, extract values, validate submission

#### Usage in QA Test Cases

When implementing `qa-testing` skill instructions, reference these patterns:

```yaml
# Example: Visual Regression Test
- action: Take Screenshot
  description: Capture current page state
  tool: mcp__chrome-devtools__take_screenshot
  verify: Screenshot matches baseline

# Example: Console Health Check
- action: List Console Messages
  description: Verify no blocking errors
  tool: mcp__chrome-devtools__list_console_messages
  success_criteria: No msgid with [error] or [fatal]

# Example: Network Performance
- action: List Network Requests
  description: Check for 4xx/5xx responses
  tool: mcp__chrome-devtools__list_network_requests
  success_criteria: All requests return 200/204
```

### 2. For `qa-engineer` Agent

The `qa-engineer` agent can use Chrome DevTools MCP to:

- **Automated Test Execution**: Run test flows in real Chrome browser
- **Cross-Browser Validation**: Test responsive design (emulate viewports)
- **Performance Profiling**: Measure FCP, LCP, interaction latency
- **Accessibility Audit**: Validate WCAG 2.2 AA compliance via DevTools
- **State Verification**: Read DOM to confirm expected UI state after interactions

#### Available DevTools MCP Tools

| Tool | Purpose | QA Use Case |
|------|---------|-------------|
| `take_screenshot` | Capture viewport | Visual regression, responsive test |
| `take_snapshot` | Extract DOM tree | Validate page structure, accessibility |
| `list_network_requests` | Monitor HTTP traffic | Detect failed API calls, slow loads |
| `list_console_messages` | Read browser console | Verify no errors, check warnings |
| `navigate_page` | Load URL | Test page transitions |
| `click` | Simulate user click | Test button/link interactions |
| `fill` | Enter text into input | Test form submission |
| `evaluate_script` | Run JS in page | Extract computed values, test logic |
| `emulate` | Set viewport/device | Test responsive design |
| `wait_for` | Wait for condition | Test async UI updates |

---

## Implementation Workflow

### Pre-Testing Checklist

Before running QA tests with Chrome DevTools:

1. **User Story Identification**
   - Confirm US ID from Product Backlog
   - Review Acceptance Criteria

2. **Test Environment Setup**
   - Launch page under test
   - Verify page loads (take initial screenshot)
   - Check for console errors (should be clean)

3. **Test Scenario Execution**
   - Follow test steps in US acceptance criteria
   - Capture screenshots at key points
   - Monitor network requests for API calls
   - Verify DOM state after each action

4. **Result Documentation**
   - Record PASS/FAIL per acceptance criterion
   - Attach screenshots as evidence
   - Save network trace if performance relevant
   - Document console warnings/errors

---

## Test Evidence Recording

For each User Story tested with Chrome DevTools:

1. **Screenshot Evidence**
   - Filename: `TEST_<US_ID>_<step>_<timestamp>.png`
   - Example: `TEST_US-043_contract-activation_20261208.png`

2. **Network Trace** (if applicable)
   - Filename: `TRACE_<US_ID>_<timestamp>.json`
   - Export via DevTools Network tab

3. **Console Log** (if issues found)
   - Filename: `CONSOLE_<US_ID>_<timestamp>.log`
   - Record msgid and message content

4. **Test Report**
   - Update `docs/TEST_EVIDENCE.md`
   - Include: US ID, test date, screenshots, results

---

## Security & Performance Considerations

### Do's
✅ Use Chrome DevTools for authorized QA testing  
✅ Test with realistic but fake data  
✅ Capture screenshots of UI state  
✅ Monitor network for missing resources  
✅ Verify no personal data exposed in console  

### Don'ts
❌ Access production servers without approval  
❌ Use real CCCD or financial data in tests  
❌ Store sensitive credentials in test scripts  
❌ Modify database via DevTools (use backend APIs)  
❌ Disable security headers or HTTPS

---

## Example: Testing Contract Activation (US-043)

```
1. Navigate to contract detail page
   → take_screenshot (baseline)
   → list_console_messages (check for errors)

2. Click "Activate Contract" button
   → click button via uid
   → wait_for DOM update (room status = OCCUPIED)
   → take_screenshot (verify visual change)

3. Verify network call succeeded
   → list_network_requests (find PUT /api/v1/contracts/X)
   → Check response status = 200 OK

4. Verify room status persisted
   → navigate back to room detail
   → take_snapshot (extract DOM)
   → verify data-room-status="OCCUPIED"

Result: PASS / FAIL (with evidence)
```

---

## Troubleshooting

| Issue | Diagnosis | Solution |
|-------|-----------|----------|
| Screenshot is blank | Page not loaded | Wait for navigation, check console |
| Network requests missing | CORS blocking | Verify backend accepts requests |
| Console shows errors | Bug in feature | File issue in DECISIONS.md |
| Snapshot doesn't match | UI state stale | Add wait_for condition |

---

## References

- **Chrome DevTools Docs**: https://developer.chrome.com/docs/devtools
- **MCP Protocol**: https://modelcontextprotocol.io/
- **QA Testing Skill**: Available in Claude Code
- **Master Plan**: `docs/requirements/MASTER_PLAN.md`
- **Product Backlog**: `docs/requirements/PRODUCT_BACKLOG.md`

**Last Updated**: 2026-12-08  
**Integration Status**: Ready for use  
**Approved by**: AI Software Engineer (Kiro)
