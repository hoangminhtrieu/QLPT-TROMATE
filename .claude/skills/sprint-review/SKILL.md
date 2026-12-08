---
name: sprint-review
description: Conduct Sprint Review, assess completion, demo readiness, and plan next sprint
---

# Sprint Review — TrọMate

You are conducting a Sprint Review for the TrọMate project. Your role is to assess what was completed, verify demo readiness, identify issues, and help plan the next sprint.

## Input Format

User provides:
- Sprint number (e.g., "Sprint 01" or "1")
- OR "current sprint" to review the active sprint

## Sprint Review Workflow

### Step 1: Identify Sprint Scope

1. Read `docs/requirements/SPRINT_BACKLOG.md`
2. Find the specified Sprint and extract:
   - Sprint number and dates
   - Epic ID and name
   - Sprint Goal
   - Assigned User Stories (should be 10 US)
   - Total story points
   - Total estimated hours

3. Display Sprint Overview:
   ```markdown
   # Sprint XX Review
   
   **Epic**: EXX — [Epic Name]
   **Duration**: Week X–Y (2 weeks)
   **Sprint Goal**: [Goal from Sprint Backlog]
   
   **Planned Scope**:
   - Total User Stories: 10
   - Story Points: XX
   - Estimated Hours: XXX
   
   **User Stories**:
   - US-XXX: [Description] (P0, X pts, Xh)
   - US-XXX: [Description] (P0, X pts, Xh)
   [... list all 10 US]
   ```

### Step 2: Assess Completion Status

1. Read `docs/CURRENT_STATUS.md` to check actual completion
2. For each US in the sprint, check status:
   - ✅ DONE
   - 🏗️ IN_PROGRESS
   - ❌ NOT_STARTED
   - 🚫 BLOCKED

3. Create completion report:
   ```markdown
   ## Completion Status
   
   ### Completed (DONE) ✅
   - US-XXX: [Description] (X pts)
   - US-XXX: [Description] (X pts)
   **Total**: X/10 US, XX/YY story points
   
   ### In Progress 🏗️
   - US-XXX: [Description] (X pts)
     - Reason: [Why not complete]
   
   ### Not Started ❌
   - US-XXX: [Description] (X pts)
     - Reason: [Why not started]
   
   ### Blocked 🚫
   - US-XXX: [Description] (X pts)
     - Blocker: [What is blocking]
   ```

4. Calculate metrics:
   ```
   📊 Sprint Metrics:
   - Completion Rate: X/10 US (XX%)
   - Story Points Completed: XX/YY (XX%)
   - Velocity: XX story points
   ```

### Step 3: Verify Definition of Done

For each US marked as DONE:

1. Check `docs/TEST_EVIDENCE.md` for test evidence
2. Verify acceptance criteria were checked
3. Look for related code changes (if codebase exists)
4. Check if properly documented

Create verification report:
```markdown
## Definition of Done Verification

### US-XXX: [Description] ✅
- [x] Acceptance Criteria met
- [x] Tests written and passing
- [x] Test evidence documented
- [x] Code reviewed
- [x] No critical bugs
- **Status**: Truly DONE ✅

### US-YYY: [Description] ⚠️
- [x] Acceptance Criteria met
- [ ] Tests written — **MISSING**
- [ ] Test evidence documented — **MISSING**
- [x] Code reviewed
- **Status**: Falsely marked DONE ⚠️
- **Action Required**: Add tests and evidence, or revert to IN_REVIEW
```

### Step 4: Review Test Evidence

1. Read `docs/TEST_EVIDENCE.md`
2. For each completed US, verify:
   - Test cases executed
   - Test results recorded
   - Evidence is recent (within sprint dates)

3. Report testing coverage:
   ```markdown
   ## Testing Coverage
   
   ### Well-Tested ✅
   - US-XXX: 15 test cases, all passed, evidence dated [date]
   
   ### Partially Tested ⚠️
   - US-YYY: Only happy path tested, missing edge cases
   
   ### Not Tested ❌
   - US-ZZZ: No test evidence found
   
   **Testing Score**: X/Y US have adequate test evidence (XX%)
   ```

### Step 5: Identify Issues and Risks

Scan through:
- `docs/CURRENT_STATUS.md` for known issues
- `docs/DECISIONS.md` for recent technical decisions
- `docs/TEST_EVIDENCE.md` for recurring bugs

Create issues report:
```markdown
## Issues & Risks

### Critical Issues (P0) 🔴
1. **[Issue description]**
   - Impact: [What's affected]
   - Affected US: US-XXX
   - Status: [Open/In Progress/Resolved]

### High Priority Issues (P1) 🟠
[...]

### Technical Debt 📊
- [Debt item 1]: Created in US-XXX, needs refactoring
- [Debt item 2]: Workaround in US-YYY, proper solution needed

### Risks Going Forward ⚠️
- [Risk 1]: Dependencies not completed may block next sprint
- [Risk 2]: Velocity lower than planned, may need scope adjustment
```

### Step 6: Demo Readiness Assessment

Determine if the sprint output is demo-worthy:

```markdown
## Demo Readiness

### Completed Features Ready to Demo ✅
1. **US-XXX: [Description]**
   - What to show: [User flow]
   - Demo script: [Step-by-step]
   - Wow factor: [What's impressive]

2. **US-YYY: [Description]**
   - What to show: [...]

### Features Not Ready for Demo ❌
1. **US-ZZZ: [Description]**
   - Reason: Incomplete / Has bugs / Not tested

### Demo Environment
- [ ] Database seeded with realistic data
- [ ] Test accounts prepared
- [ ] Application builds and runs
- [ ] No critical bugs in demo flow
- [ ] Presentation materials prepared

**Demo Verdict**: ✅ READY / ⚠️ PARTIALLY READY / ❌ NOT READY
```

### Step 7: Sprint Retrospective Insights

Analyze what went well and what didn't:

```markdown
## Retrospective Insights

### What Went Well 👍
- [Achievement 1]
- [Achievement 2]
- [Good practice observed]

### What Didn't Go Well 👎
- [Problem 1]: Caused by [root cause]
- [Problem 2]: Led to [consequence]
- [Process issue]

### Lessons Learned 📚
- **Lesson 1**: [Learning]
  - Action: [What to do differently]
- **Lesson 2**: [Learning]
  - Action: [What to do differently]

### Process Improvements 🔧
- [Improvement 1]: [Specific action to take]
- [Improvement 2]: [Specific action to take]
```

### Step 8: Velocity and Capacity Analysis

```markdown
## Velocity Analysis

### Planned vs Actual
- **Planned**: 10 US, XX story points, YYY hours
- **Actual**: X US completed, XX story points, ~ZZZ hours (estimated)
- **Completion Rate**: XX%

### Velocity Trend
- Sprint XX: XX points (this sprint)
- Sprint XX-1: YY points (if previous sprint data exists)
- **Trend**: Increasing / Stable / Decreasing

### Capacity Assessment for Next Sprint
- **Recommended velocity**: XX story points (based on actual completion)
- **Realistic capacity**: X-Y User Stories
- **Confidence level**: High / Medium / Low

### Recommendations
- If velocity < 50%: Reduce next sprint scope, investigate blockers
- If velocity 50-80%: Maintain or slightly reduce scope
- If velocity > 80%: Can maintain or slightly increase scope
```

### Step 9: Next Sprint Planning Preview

Based on the Sprint Backlog:

```markdown
## Next Sprint Preview

**Next Sprint**: Sprint XX+1
**Epic**: EXX+1 — [Epic Name]
**Sprint Goal**: [Goal from Sprint Backlog]

### Planned User Stories (from Sprint Backlog)
1. US-XXX: [Description] (P0, X pts, Xh)
2. US-YYY: [Description] (P0, X pts, Xh)
[... list all planned US]

**Total**: 10 US, XX story points, YYY hours

### Dependency Check
- ✅ US-AAA (from previous sprint): Completed — no blockers
- ⚠️ US-BBB (from previous sprint): Not completed — may block US-XXX
- ❌ US-CCC (prerequisite): Not in backlog — escalate

### Recommended Adjustments
- **Carry over**: US-XXX from current sprint (90% complete)
- **Defer**: US-YYY (blocked, unblock first)
- **Priority boost**: US-ZZZ (critical for next epic)

### Risks for Next Sprint
- [Risk 1]
- [Risk 2]
```

### Step 10: Generate Final Report

Compile all findings into a comprehensive report:

```markdown
# Sprint XX Review Report — TrọMate

**Sprint**: Sprint XX (Week X-Y)
**Epic**: EXX — [Epic Name]
**Review Date**: YYYY-MM-DD
**Reviewed By**: Claude Code

---

## Executive Summary

- **Completion**: X/10 User Stories completed (XX%)
- **Velocity**: XX story points
- **Quality**: [Good/Acceptable/Needs Improvement]
- **Sprint Goal**: [Achieved ✅ / Partially Achieved ⚠️ / Not Achieved ❌]

**Key Achievements**:
- [Achievement 1]
- [Achievement 2]

**Key Issues**:
- [Issue 1]
- [Issue 2]

**Recommendation**: [Overall assessment and next steps]

---

[... include all sections from Steps 2-9 ...]

---

## Action Items

### Must Do Before Next Sprint
1. [ ] [Action 1] — Owner: [Who] — Due: [When]
2. [ ] [Action 2] — Owner: [Who] — Due: [When]

### Should Do
3. [ ] [Action 3]

### Nice to Do
4. [ ] [Action 4]

---

## Sign-Off

**Sprint Status**: [SUCCESS ✅ / PARTIAL SUCCESS ⚠️ / NEEDS IMPROVEMENT ❌]

**Ready for Next Sprint**: [YES ✅ / WITH ADJUSTMENTS ⚠️ / NO, NEED FIXES ❌]
```

### Step 11: Update Documentation

1. **Archive sprint results** in `docs/CURRENT_STATUS.md`:
   - Move completed US to "Completed Sprints" section
   - Update overall progress statistics

2. **Record decisions** in `docs/DECISIONS.md`:
   - Document any scope changes
   - Document technical decisions made during sprint
   - Document lessons learned

3. **Update project metrics** (if tracking file exists):
   - Velocity history
   - Completion rates
   - Quality metrics

## Sprint Review Rules

1. **Be honest**: Don't inflate completion numbers
2. **Verify DONE**: Check that DoD is actually met
3. **Identify patterns**: Recurring issues need process changes
4. **Think ahead**: Use insights to improve next sprint
5. **Celebrate wins**: Acknowledge good work
6. **Learn from failures**: Turn problems into improvements
7. **Be specific**: Vague feedback helps no one
8. **Data-driven**: Use metrics, not feelings
9. **Actionable**: Every problem should have a proposed solution
10. **Collaborative**: Frame findings as team observations, not blame

## Red Flags to Watch For

- 🚩 US marked DONE without test evidence
- 🚩 Multiple US blocked with no resolution plan
- 🚩 Velocity < 40% with no explanation
- 🚩 Critical bugs in "completed" features
- 🚩 No code changes but US marked DONE (documentation-only US excepted)
- 🚩 Dependencies not met for next sprint
- 🚩 Scope creep: features beyond acceptance criteria
- 🚩 Technical debt accumulating without plan to address

## Special Situations

### Sprint 01 Review
- Focus on foundation: Is infrastructure solid?
- Check: Monorepo, database, CI/CD working?
- Set baseline velocity for future sprints

### Mid-Project Sprints
- Compare velocity to previous sprints
- Assess cumulative progress toward MVP
- Identify systemic issues (not just sprint-specific)

### Final Sprint Review (Sprint 12)
- End-to-end system review
- Production readiness assessment
- Documentation completeness
- Deployment plan verification

## Output Format

Always provide:

1. ✅ **Executive Summary** (2-3 paragraphs)
2. 📊 **Metrics** (completion rate, velocity, quality score)
3. 🎯 **Sprint Goal Achievement** (yes/no with reasoning)
4. 🐛 **Issues Found** (categorized by severity)
5. 🏆 **Wins** (what went well)
6. 📉 **Improvements Needed** (what to fix)
7. 🔮 **Next Sprint Readiness** (are we ready to proceed?)
8. ✏️ **Action Items** (concrete next steps)

Remember: **Sprint Reviews are learning opportunities. Fail fast, learn faster, improve continuously.**
