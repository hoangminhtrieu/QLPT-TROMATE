# Backlog Management Rules — TrọMate

## Source of Truth

### Primary Documents

1. **Product Backlog**: `docs/requirements/PRODUCT_BACKLOG.md`
   - Contains all 120 User Stories (US-001 to US-120)
   - Includes descriptions, priorities, story points, acceptance criteria
   - Single source of truth for feature requirements

2. **Sprint Backlog**: `docs/requirements/SPRINT_BACKLOG.md`
   - Maps User Stories to 12 Sprints (Sprint 01 to Sprint 12)
   - Contains 360 tasks (3 tasks per US: analysis/design, implementation, testing)
   - Tracks dependencies and assignments

3. **Master Plan**: `docs/requirements/MASTER_PLAN.md`
   - High-level architecture and business requirements
   - Epic definitions (E01 to E12)
   - Project timeline and scope

### Original Source Files

Located in `docs/`:
- `Ke_Hoach_PropTech_All_in_One_10_Diem_V2.docx` (Master Plan)
- `ProductBacklog.xlsx` (Product Backlog)
- `Sprint_Backlog_PropTech_120_US_V4.xlsx` (Sprint Backlog)

**These files must NOT be modified by AI or automated processes.**

## User Story Management

### User Story Format

```
US-XXX | [Epic] | [Role] | Description | Priority | Story Points | Estimation | Release | Sprint | Dependencies | Status
```

**Example**:
```
US-005 | E01 | Lập trình viên | Là Lập trình viên, tôi muốn khởi tạo monorepo client/server bằng TypeScript để phát triển thống nhất. | P0 | 3 | 7h | MVP | Sprint 01 | - | CHƯA BẮT ĐẦU
```

### User Story ID Rules

1. **IDs are immutable**: US-001 to US-120 (US-125 is the last defined)
2. **Never create new US IDs** without user approval
3. **Never renumber** existing User Stories
4. **Never delete** User Stories (mark as CANCELLED if needed)
5. **US-126 to US-999 are reserved** for future expansion

### Status Values

User Stories and Tasks can have these statuses:

- `CHƯA BẮT ĐẦU` / `NOT_STARTED`: Not yet started
- `ĐANG LÀM` / `IN_PROGRESS`: Currently being worked on
- `BLOCKED`: Waiting on dependency or decision
- `CHỜ REVIEW` / `IN_REVIEW`: Awaiting review or approval
- `HOÀN THÀNH` / `DONE`: Completed and meets Definition of Done
- `CANCELLED`: Removed from scope (requires approval)

**Status Change Rules**:
- Only mark `DONE` when ALL acceptance criteria are met
- `BLOCKED` status must include reason in notes
- Status updates must be recorded in `docs/CURRENT_STATUS.md`

### Priority Levels

- `P0` / `CAO`: Critical, must have for MVP
- `P1`: High priority, should have
- `P2`: Medium priority, nice to have
- `P3`: Low priority, future enhancement

## Sprint Management

### Sprint Structure

- **12 Sprints** × **2 weeks each** = 24 weeks total
- **Sprint 01-10**: MVP features (100 US)
- **Sprint 11-12**: R2 (Release 2) features (20 US)

### Epic to Sprint Mapping

| Sprint | Epic | Focus Area | US Count |
|--------|------|------------|----------|
| Sprint 01 | E01 | Nền tảng & thiết kế | 10 |
| Sprint 02 | E02 | Tài khoản & phân quyền | 10 |
| Sprint 03 | E03 | Khu trọ & cấu hình | 10 |
| Sprint 04 | E04 | Phòng & tài sản | 10 |
| Sprint 05 | E05 | Hợp đồng & cư dân | 10 |
| Sprint 06 | E06 | Điện nước & dịch vụ | 10 |
| Sprint 07 | E07 | Hóa đơn & công nợ | 10 |
| Sprint 08 | E08 | VietQR & thanh toán | 10 |
| Sprint 09 | E09 | Bài đăng & mạng xã hội | 10 |
| Sprint 10 | E10 | 1-Click Sync & CTV | 10 |
| Sprint 11 | E11 | Bản đồ, tìm kiếm & chat | 10 |
| Sprint 12 | E12 | Kiểm duyệt, vận hành & QA | 10 |

### Task Breakdown

Each User Story has exactly **3 tasks**:

1. **T-XXX-01**: Phân tích & thiết kế (Analysis & Design) — ~20% of US hours
2. **T-XXX-02**: Lập trình & tích hợp (Implementation) — ~55% of US hours
3. **T-XXX-03**: Kiểm thử & nghiệm thu (Testing & Acceptance) — ~25% of US hours

**Task ID Format**: `T-{US_NUMBER}-{TASK_NUMBER}`
- Example: US-005 → T-005-01, T-005-02, T-005-03

## Working with User Stories

### Before Starting a User Story

1. **Read the US from Product Backlog**
2. **Check dependencies** (some US require others to be completed first)
3. **Verify Sprint assignment** in Sprint Backlog
4. **Review Acceptance Criteria** thoroughly
5. **Check for conflicts** with other in-progress US
6. **Update status** to `ĐANG LÀM` in `docs/CURRENT_STATUS.md`

### While Working on a User Story

1. **Follow Acceptance Criteria exactly** (no deviation without approval)
2. **Implement all 3 tasks**:
   - Design/analysis
   - Implementation
   - Testing
3. **Document decisions** in `docs/DECISIONS.md` if deviating from plan
4. **Write tests** as part of the implementation
5. **Update progress** regularly

### Completing a User Story

**Definition of Done (DoD)**:

✅ All acceptance criteria met
✅ Code implemented and reviewed
✅ Unit tests written and passing
✅ Integration tests passing (if applicable)
✅ No critical/blocker bugs remaining
✅ Documentation updated
✅ Lint and type checks passing
✅ Build succeeds
✅ Test evidence recorded in `docs/TEST_EVIDENCE.md`
✅ Database migrations created (if schema changed)
✅ No regression in existing features

**Only when ALL above items are complete, mark status as `HOÀN THÀNH`.**

### Acceptance Criteria

Acceptance Criteria are **binding requirements**. Examples:

**US-006**: Là Lập trình viên, tôi muốn cấu hình MySQL và Prisma migration để quản lý schema an toàn.
- ✅ Migration chạy trên DB mới
- ✅ Seed dữ liệu mẫu không chứa dữ liệu thật

**US-043**: Là Chủ trọ, tôi muốn kích hoạt hợp đồng và cập nhật phòng để bắt đầu quản lý lưu trú.
- ✅ Không có hợp đồng ACTIVE chồng kỳ cho cùng phòng
- ✅ Cập nhật nguyên tử (transaction)

## Dependency Management

### Dependency Rules

1. **Check dependencies before starting**: Many US depend on infrastructure US
2. **Common dependencies**:
   - US-005 (Monorepo setup) → Required for most US
   - US-006 (Database & Prisma) → Required for backend US
   - US-016 (Authorization) → Required for protected resources
3. **Document in Sprint Backlog**: Dependencies column shows prerequisite US

### Handling Blocked User Stories

If a US is blocked:
1. Mark status as `BLOCKED`
2. Document reason in `docs/CURRENT_STATUS.md`
3. Identify what needs to be unblocked
4. Work on non-blocked US in the meantime
5. Re-prioritize if necessary (with approval)

## Scope Management

### What is IN SCOPE

- 120 User Stories defined in Product Backlog (US-001 to US-125)
- Features explicitly described in Acceptance Criteria
- Technical implementation required to meet business rules

### What is OUT OF SCOPE (Without Approval)

❌ Features not in any User Story
❌ "Nice to have" additions beyond Acceptance Criteria
❌ Performance optimizations not blocking core functionality
❌ Refactoring for elegance (unless it fixes a bug)
❌ New frameworks or tools beyond the tech stack
❌ User Stories beyond US-125

### Adding New Work

To add work not in the backlog:
1. **Justify the need** (bug fix, missing requirement, blocker)
2. **Document in `docs/DECISIONS.md`**
3. **Get user approval** before implementation
4. **Assign a temporary ID** (e.g., TASK-001, BUG-001) — not a new US ID
5. **Link to related US** if applicable

## Tracking Progress

### Current Status Document

`docs/CURRENT_STATUS.md` must track:
- Sprint currently in progress
- User Stories in progress (with assignee)
- Completed User Stories (with completion date)
- Blocked User Stories (with reason)
- Overall progress statistics

### Test Evidence Document

`docs/TEST_EVIDENCE.md` must record:
- US ID and description
- Test cases executed
- Test results (pass/fail)
- Screenshots or logs (if applicable)
- Date tested
- Tester name

### Decisions Document

`docs/DECISIONS.md` must log:
- Architectural decisions (ADR format)
- Deviations from original plan
- Scope changes
- Technical trade-offs
- Rationale for each decision

## Reporting

### Daily/Weekly Progress Reports

Must include:
1. **Completed**: Which US were finished (with DoD verification)
2. **In Progress**: Which US are being worked on
3. **Blocked**: Which US are blocked and why
4. **Next**: Which US will be started next
5. **Risks**: Any risks or concerns

### Sprint Review

At end of each Sprint:
1. **Demo completed US** (must work end-to-end)
2. **Review Sprint Goal** achievement
3. **Document lessons learned**
4. **Plan next Sprint** (if continuing)

## Conflict Resolution

### When Documents Conflict

Priority order:
1. **Product Backlog** (feature requirements, acceptance criteria)
2. **Sprint Backlog** (task breakdown, sprint assignment)
3. **Master Plan** (architecture, high-level design)
4. **CLAUDE.md** (development rules, governance)

If conflict found:
1. **Do NOT silently choose** one over the other
2. **Document the conflict** in `docs/DECISIONS.md`
3. **Request user clarification**
4. **Wait for approval** before proceeding

### When Acceptance Criteria are Unclear

1. **Interpret conservatively** (simplest valid implementation)
2. **Document interpretation** in task notes
3. **Ask user for clarification** if critical decision
4. **Mark as `IN_REVIEW`** if uncertain about completion

## Estimation and Velocity

### Story Points

- **1-2 points**: Very simple task (1-5 hours)
- **3 points**: Simple task (5-10 hours)
- **5 points**: Medium task (10-15 hours)
- **8 points**: Complex task (15-25 hours)
- **13 points**: Very complex (25-40 hours) — consider splitting

### Velocity Tracking

- **Target velocity**: ~10 US per Sprint (per team)
- **Track actual hours** vs. estimated hours
- **Adjust estimates** based on actual velocity
- **Don't over-commit**: Better to under-promise and over-deliver

## Prohibited Actions

1. ❌ Creating new User Story IDs without approval
2. ❌ Modifying Acceptance Criteria without approval
3. ❌ Marking US as DONE without meeting all criteria
4. ❌ Skipping tests to "finish faster"
5. ❌ Implementing features not in any User Story
6. ❌ Changing US priority without approval
7. ❌ Deleting or renumbering existing User Stories
8. ❌ Modifying the original Excel/Word source files
9. ❌ Working on US with unmet dependencies
10. ❌ Claiming completion without test evidence

## References

- Product Backlog: `docs/requirements/PRODUCT_BACKLOG.md`
- Sprint Backlog: `docs/requirements/SPRINT_BACKLOG.md`
- Master Plan: `docs/requirements/MASTER_PLAN.md`
- Current Status: `docs/CURRENT_STATUS.md`
- Test Evidence: `docs/TEST_EVIDENCE.md`
- Decisions: `docs/DECISIONS.md`
