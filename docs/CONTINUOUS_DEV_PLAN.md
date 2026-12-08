# TrọMate — Continuous Development Plan

**Created**: 2024-12-08
**Status**: Proposed (Awaiting Approval)

---

## 1. Environment Assessment

### ✅ Available
- **Node.js**: v24.19.0 (LTS, excellent)
- **npm**: 11.17.0
- **Git**: Available (repository just initialized)
- **Chrome DevTools MCP**: Configured in `.mcp.json`
- **Claude Code**: Running with full context
- **Documentation**: Complete (Product Backlog, Sprint Backlog, Master Plan, governance rules)

### ⚠️ Missing Critical Components
- **MySQL**: Not installed or not in PATH
- **Monorepo**: Not created (US-005 not implemented)
- **Prisma**: Not initialized (US-006 not implemented)
- **CI/CD**: Not configured (US-010 not implemented)

### 🔴 Blockers for Automation
- **No codebase exists**: Cannot run tests, cannot deploy
- **No database**: Cannot test data operations
- **No git remote**: Cannot push/PR (safe, actually)

---

## 2. Automation Capability Analysis

### What Claude Code CAN Do (Safe & Automated)

1. **Code Generation**
   - ✅ Create files, folders, monorepo structure
   - ✅ Generate TypeScript/React/Express code
   - ✅ Write tests (unit, integration, E2E)
   - ✅ Create Prisma schemas and migrations

2. **Testing**
   - ✅ Run npm scripts (`npm test`, `npm run build`)
   - ✅ Execute linting and type checking
   - ⚠️ Chrome DevTools testing (available via MCP, needs setup)

3. **Version Control**
   - ✅ Git add, commit, branch
   - ✅ Track changes
   - ❌ Cannot push to remote (requires credentials)

4. **Progress Tracking**
   - ✅ Update CURRENT_STATUS.md
   - ✅ Update TEST_EVIDENCE.md
   - ✅ Update DECISIONS.md

### What Claude Code CANNOT Do (Requires Manual Setup)

1. **Database Operations**
   - ❌ Install MySQL server
   - ❌ Create databases
   - ⚠️ Can run Prisma migrations once DB exists

2. **External Services**
   - ❌ Deploy to production
   - ❌ Configure cloud services
   - ❌ Set up CI/CD runners (GitHub Actions needs repo)

3. **User Decisions**
   - ❌ Approve scope changes
   - ❌ Mark US as DONE without verification
   - ❌ Bypass security rules

### Claude Code Limitations

- **No persistent background loops**: Each session is interactive
- **No scheduling**: Cannot run on a cron schedule
- **Permission system**: Will ask for approval on destructive actions
- **Context window**: Large codebases may exceed context (manageable with chunking)

---

## 3. Proposed Continuous Development Workflow

### Workflow Design: Vertical Slice Iteration

```
┌─────────────────────────────────────────────────┐
│ START: Select Next US                           │
│ - Check dependencies                            │
│ - Check CURRENT_STATUS.md                       │
│ - Prioritize by Sprint order                    │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│ PHASE 1: Analysis & Design (T-XXX-01)           │
│ - Read US acceptance criteria                   │
│ - Review related code                           │
│ - Identify files to create/modify               │
│ - Document approach in DECISIONS.md             │
│ Time limit: 15 minutes                          │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│ PHASE 2: Implementation (T-XXX-02)              │
│ - Create/modify source files                    │
│ - Write business logic                          │
│ - Write tests alongside code (TDD)              │
│ - Run lint + typecheck after each file          │
│ Time limit: 2 hours                             │
│ Checkpoint: Save git commit if partial          │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│ PHASE 3: Testing & Verification (T-XXX-03)      │
│ - Run unit tests                                │
│ - Run integration tests (if DB needed)          │
│ - Run E2E tests (Chrome MCP if UI)              │
│ - Verify acceptance criteria                    │
│ Time limit: 1 hour                              │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│ DECISION: Tests Pass?                           │
└─────┬───────────────────────────────────┬───────┘
      │ YES                                │ NO
      ▼                                    ▼
┌─────────────────────┐      ┌─────────────────────────┐
│ Record Evidence     │      │ Debug & Fix             │
│ - Update TEST_      │      │ - Analyze failure       │
│   EVIDENCE.md       │      │ - Fix root cause        │
│ - Git commit        │      │ - Retry (max 3 times)   │
│ - Mark task DONE    │      │ - If still fails:       │
└──────┬──────────────┘      │   mark BLOCKED          │
       │                     └───────┬─────────────────┘
       │                             │
       ▼                             ▼
┌─────────────────────┐      ┌─────────────────────────┐
│ Update Status       │      │ Report Blocker          │
│ - CURRENT_STATUS.md │      │ - Document issue        │
│ - Calculate progress│      │ - Request user help     │
└──────┬──────────────┘      │ - Skip to next US       │
       │                     └─────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────────┐
│ Select Next US (or stop if none ready)          │
└─────────────────────────────────────────────────┘
```

### Safety Limits

1. **Time Limits per Phase**
   - Analysis: 15 minutes
   - Implementation: 2 hours
   - Testing: 1 hour
   - **Total per US: 3.25 hours max**

2. **Retry Limits**
   - Test failures: 3 attempts max
   - Build failures: 2 attempts max
   - After limit: mark BLOCKED, document, move on

3. **Checkpointing**
   - Git commit after each completed task
   - Save CURRENT_STATUS.md every 30 minutes
   - Recovery: last commit + status file

4. **Mandatory Stops**
   - Any security violation detected
   - Destructive operation attempted
   - User approval required (scope change, schema change)
   - Database connection lost (for data-related US)

---

## 4. MVP Development Roadmap

### Priority Order (Adjusted for Feasibility)

#### Phase 0: Foundation (Critical Path) — Week 1
**Goal**: Working monorepo with basic tooling

| US | Description | Hours | Why First |
|----|-------------|-------|-----------|
| US-005 | Initialize monorepo client/server TypeScript | 7h | Required for all code |
| US-010 | CI: lint/typecheck/build | 7h | Catch errors early |
| US-004 | Design system (Tailwind setup) | 12h | UI foundation |
| US-003 | Responsive layout | 19h | Base template |

**Total**: 45h (~6 days at 8h/day)

**Blockers**: None (can start immediately)

#### Phase 1: Database Foundation — Week 2
**Goal**: MySQL + Prisma working

| US | Description | Hours | Why Now |
|----|-------------|-------|---------|
| US-006 | MySQL + Prisma migration | 19h | Required for all data work |
| US-007 | ERD + business rules | 7h | Schema design guide |
| US-009 | Dev/test environments | 19h | Separate DB instances |

**Total**: 45h

**Blockers**: 
- ⚠️ **MySQL must be installed manually** (cannot automate)
- User must provide DB credentials

#### Phase 2: Authentication — Week 3-4
**Goal**: Users can register and log in

| US | Description | Hours | Dependencies |
|----|-------------|-------|--------------|
| US-011 | Register with email/password | 12h | US-006 |
| US-012 | Login/logout | 19h | US-006, US-011 |
| US-015 | Multi-role support | 7h | US-012 |
| US-016 | Ownership authorization | 12h | US-012 |

**Total**: 50h

**Deliverable**: Users can create accounts and log in securely

#### Phase 3: Property Management — Week 5-6
**Goal**: Landlords can manage houses and rooms

| US | Description | Hours | Dependencies |
|----|-------------|-------|--------------|
| US-021 | CRUD houses | 12h | US-016 |
| US-023 | House settings dashboard | 7h | US-021 |
| US-031 | CRUD rooms | 12h | US-021 |
| US-032 | Room details + photos | 12h | US-031 |

**Total**: 43h

**Deliverable**: Landlords can create properties

#### Phase 4: Listings & Search (MVP Core) — Week 7-9
**Goal**: Seekers can find rooms

| US | Description | Hours | Dependencies |
|----|-------------|-------|--------------|
| US-081 | Create listing | 12h | US-032 |
| US-082 | Public listing page | 12h | US-081 |
| US-091 | Search + filters | 19h | US-082 |
| US-092 | Map view (Leaflet) | 19h | US-091 |
| US-093 | Room detail page | 7h | US-082 |

**Total**: 69h

**Deliverable**: Basic property search working (like a simple real estate site)

#### Phase 5: Breakthrough Features — Week 10-12
**Goal**: Differentiation from competitors

| Feature | US | Hours | Why MVP |
|---------|----|----|---------|
| **Vacancy Evidence** | US-126, US-127, US-128 | 24h* | Build trust, unique value |
| **TrueRent** | US-123 | 12h* | Help seekers, calculable |
| **RentSafe** | US-129 | 12h* | Safety focus, text-based |

**Total**: ~48h

***Note**: US-126 to US-130 lack Priority/Estimation — using estimates

**Deliverable**: 
- Landlords can upload vacancy videos
- Seekers can calculate true rent costs
- Basic safety checklist available

#### Phase 6: Contracts (If Time Permits) — Week 13-14
**Goal**: Digital contract management

| US | Description | Hours | Dependencies |
|----|-------------|-------|--------------|
| US-041 | Create contract | 12h | US-032 |
| US-043 | Activate contract + room status | 19h | US-041 |

**Total**: 31h

**Note**: This may be **R2** if timeline is tight.

---

## 5. What Must Be Done Manually (By You)

### One-Time Setup (Before Automation Starts)

1. **Install MySQL 8.x**
   ```bash
   # Windows: Download MySQL installer
   # Or use Docker: docker run -d -p 3306:3306 -e MYSQL_ROOT_PASSWORD=password mysql:8
   ```

2. **Create Databases**
   ```sql
   CREATE DATABASE tromate_dev;
   CREATE DATABASE tromate_test;
   ```

3. **Create `.env` File** (I'll create template, you fill secrets)
   ```env
   DATABASE_URL="mysql://root:YOUR_PASSWORD@localhost:3306/tromate_dev"
   TEST_DATABASE_URL="mysql://root:YOUR_PASSWORD@localhost:3306/tromate_test"
   JWT_SECRET="generate-a-secure-random-string-here"
   ```

4. **Review and Approve This Plan**
   - Confirm MVP scope is correct
   - Approve automation workflow
   - Set any additional constraints

### Ongoing Manual Tasks

1. **Decision Approval**
   - Scope changes
   - Database schema changes (review migrations)
   - Security-sensitive changes

2. **Final Testing**
   - Manual browser testing for critical flows
   - Accessibility testing
   - Security review before any public deployment

3. **Environment Management**
   - Keep MySQL running
   - Monitor disk space
   - Restart Claude Code if it stops

---

## 6. How Continuous Development Will Work

### Session Model

Since Claude Code cannot run in background loops, we use a **session continuation model**:

1. **You start a session**: "Continue development"
2. **I work for 2-4 hours**: Complete 1-2 User Stories
3. **I report progress**: Update status files, git commits
4. **Session ends** (context limit, time limit, or blocker)
5. **Next session resumes** from last checkpoint

### Resume Mechanism

**Every session starts with**:
1. Read `docs/CURRENT_STATUS.md`
2. Read last git commit
3. Check for BLOCKED items
4. Select next US by dependency order
5. Continue work

**Checkpoints**:
- Git commit after each task completion
- Status file updated every 30 minutes
- Evidence file updated after tests pass

### Manual Intervention Points

**I will STOP and ask for approval when**:
1. US acceptance criteria are ambiguous
2. Database schema needs major change
3. Test fails 3 times (need debugging help)
4. Security concern detected
5. Scope expansion tempting (will resist, but will note)

---

## 7. Risks & Mitigations

### Technical Risks

| Risk | Impact | Mitigation |
|------|--------|------------|
| MySQL not installed | 🔴 Blocker | Manual setup required (Phase 1) |
| Context window overflow | 🟡 Medium | Work in vertical slices, commit often |
| Test environment instability | 🟡 Medium | Separate test DB, mock external services |
| Chrome MCP issues | 🟡 Medium | Fall back to manual E2E testing |

### Process Risks

| Risk | Impact | Mitigation |
|------|--------|------------|
| Claude Code session ends mid-task | 🟡 Medium | Checkpoint every 30min, resume from status |
| Automation makes wrong decisions | 🟢 Low | Follow strict rules, ask when uncertain |
| US dependencies block progress | 🟡 Medium | Work on independent US in parallel |
| Timeline pressure skips tests | 🔴 High | **Enforce DoD**, no exceptions |

### Business Risks

| Risk | Impact | Mitigation |
|------|--------|------------|
| MVP scope too large | 🔴 High | Focus on Phase 0-5 only (Weeks 1-12) |
| Breakthrough features delay core | 🟡 Medium | Implement after search works |
| 10-week demo vs 24-week plan | 🔴 High | Clarify actual demo scope with PO |

---

## 8. Success Criteria

### After Phase 0-4 (Week 1-6)
- ✅ Monorepo working
- ✅ MySQL + Prisma operational
- ✅ Users can register/login
- ✅ Landlords can create houses and rooms
- ✅ Basic UI responsive on mobile + desktop

### After Phase 5 (Week 7-9)
- ✅ Seekers can search and view listings
- ✅ Map view shows properties
- ✅ Room details page works

### After Phase 6 (Week 10-12) — MVP DONE
- ✅ Vacancy Evidence working
- ✅ TrueRent calculator functional
- ✅ RentSafe checklist available
- ✅ 70%+ test coverage
- ✅ No P0 bugs
- ✅ Demo-ready

### Definition of "Demo-Ready"
- Seeded with realistic (fake) data
- Core user flows work end-to-end
- Responsive on mobile browser
- Hosted somewhere accessible (localhost OK for initial demo)
- No console errors on happy path

---

## 9. Monitoring & Recovery

### Progress Tracking

**Automatic Updates**:
- `docs/CURRENT_STATUS.md`: After each US completion
- `docs/TEST_EVIDENCE.md`: After each test run
- `docs/DECISIONS.md`: When technical decisions made
- Git commits: After each task completion

**Daily Report** (you can request anytime):
```
Sprint: X
Completed today: US-XXX (3h), US-YYY (5h)
In progress: US-ZZZ (50% done)
Blocked: None / US-AAA (waiting for DB setup)
Next: US-BBB, US-CCC
```

### Recovery from Interruptions

**If session ends unexpectedly**:
1. Restart Claude Code
2. Say "Resume TrọMate development"
3. I will:
   - Read `CURRENT_STATUS.md`
   - Check last commit
   - Verify builds still work
   - Continue from last checkpoint

**If errors accumulate**:
- After 3 failed attempts on same US: mark BLOCKED, skip
- After 5 consecutive US blocked: request full review session
- If build breaks: revert last commit, analyze, retry once

---

## 10. Recommended Execution Plan

### STEP 1: Manual Setup (You do this)
⏱️ **Time**: 1-2 hours

1. Install MySQL 8.x (or Docker)
2. Create `tromate_dev` and `tromate_test` databases
3. Approve this plan
4. Provide DB credentials when I ask

### STEP 2: Foundation Sprint (Automated)
⏱️ **Time**: ~6 days

**Command**: "Start Phase 0: Foundation"

I will implement:
- US-005: Monorepo setup
- US-010: CI pipeline
- US-004: Design system
- US-003: Responsive layout

**Checkpoint**: You review and test the basic UI

### STEP 3: Database Sprint (Semi-automated)
⏱️ **Time**: ~6 days

**Command**: "Start Phase 1: Database Foundation"

I will implement:
- US-006: Prisma + migrations (needs your DB credentials)
- US-007: ERD documentation
- US-009: Environment configuration

**Checkpoint**: You verify DB migrations work

### STEP 4: Continuous Feature Development (Automated)
⏱️ **Time**: 8-10 weeks

**Command**: "Continue development" (repeat each session)

I will work through Phases 2-6 in order, stopping for approvals as needed.

### STEP 5: Testing & Polish (Semi-automated)
⏱️ **Time**: 1-2 weeks

Manual browser testing, bug fixes, final integration checks.

---

## 11. What I Will NOT Do (Safety Boundaries)

❌ **Never**:
1. Deploy to production without explicit approval
2. Delete database tables (only add/modify via migrations)
3. Commit secrets or credentials
4. Skip tests to "go faster"
5. Mark US as DONE without passing tests
6. Implement features not in Product Backlog
7. Change business rules in Acceptance Criteria
8. Bypass authorization checks
9. Use real personal data in seeds
10. Push code to remote git (no credentials)

⚠️ **Always Ask First**:
1. Database schema changes (review migration)
2. Changes to authentication/authorization logic
3. Adding new dependencies (npm packages)
4. Scope expansions (feature requests outside backlog)
5. Changes to file upload/security logic

---

## 12. Next Actions

### Immediate (Waiting for Your Approval)

**Option A: Full Automation**
- Approve this plan as-is
- I start Phase 0 immediately
- You handle MySQL setup in parallel
- We sync when Phase 1 needs DB

**Option B: Staged Approval**
- Approve Phase 0 only (US-005, US-010, US-004, US-003)
- Review results before continuing
- Approve Phase 1+ after seeing Phase 0 quality

**Option C: Manual Step-by-Step**
- No automation
- I implement one US at a time per your request
- You review each before next US

### Configuration Options

**If you want faster progress**:
- I can work on independent US in parallel (e.g., US-004 + US-003)
- Accept slightly lower test coverage (60% instead of 70%)
- Defer non-MVP features to R2

**If you want higher quality**:
- I add security tests for every endpoint
- I write E2E tests for every user flow
- I add accessibility tests
- Full code review documentation

---

## 13. Questions for You

Before I start, please clarify:

1. **MySQL Setup**: Will you install MySQL locally, or should I use Docker in the automation?

2. **Timeline Priority**: 
   - Fastest demo (Phase 0-4 only, 6 weeks)
   - Full MVP with breakthrough features (Phase 0-6, 12 weeks)
   - Original 24-week plan (all 120+ US)

3. **Approval Model**: 
   - Review after each phase
   - Review after each day
   - Full trust mode (I work for days, you review at end)

4. **US-120 to US-133**: Should I include these (pending Priority/Estimation) or focus on US-001 to US-119 only?

5. **Git Remote**: Should I push to a repository, or keep everything local?

---

## Conclusion

**What is possible**:
- ✅ Automated vertical slice development (US by US)
- ✅ Automated testing and evidence recording
- ✅ Checkpoint-based recovery
- ✅ Safe, rule-following implementation

**What is NOT possible**:
- ❌ True "continuous" background execution (Claude Code is session-based)
- ❌ Automated MySQL installation
- ❌ Automated production deployment
- ❌ Working without any human oversight

**Recommended Approach**:
Start with **Option B: Staged Approval** to validate the workflow, then move to **Option A: Full Automation** once you're confident.

**Estimated Time to Demo-Ready MVP**:
- Phase 0-4 (Core): **6 weeks** (login + search working)
- Phase 5 (Breakthrough): **+3 weeks** (Vacancy Evidence, TrueRent)
- Phase 6 (Contracts): **+2 weeks** (if time permits)
- **Total: 9-11 weeks** to demo-ready MVP

This is aggressive but achievable with automation. The original 24-week plan covers all 120 US including invoices, payments, chat, map, etc.

**Next Step**: Your approval and answers to the 5 questions above.

---

**Safety Guarantee**: This plan follows all CLAUDE.md rules. No destructive actions, no scope changes, no bypassing security. Everything documented, tested, and reversible.
