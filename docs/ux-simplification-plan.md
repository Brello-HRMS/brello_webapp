# Brello webapp — UX simplification list

Prepared 2026-12-23. Implemented on branch `feature/ux-simplification` (webapp + server); items that need backend work are listed in the commit message.

**Goal:** make every module as simple as it can be without losing functionality.
**Method:** each module's screens were read in code (paths below are relative to `brello_webapp/src`). Key claims were re-checked by hand.

Tags: **[Broken]** = doesn't work today (fix regardless) · **[Simplify]** = works, but costs the user clicks/fields/thought · **[Decide]** = needs a product decision.

---

## Part A — The principles we'll apply everywhere

1. **Short forms, "More options" for the rest.** Ask only what's needed to create the thing; everything else is optional or editable later.
2. **One primary action per screen**, driven by the record's state (Draft → *Send*, Accepted → *Convert*). Secondary actions go in a "⋯" menu.
3. **Row click opens the record.** No hunting for an eye/pencil icon. Row actions in a "⋯" menu that shows only valid actions (no greyed-out icon clusters).
4. **Approvals are inline and bulk.** Approve/Reject on the row, checkbox select + "Approve selected". `DataTable` already supports `enableRowSelection` / `onRowClick` — almost no page uses them.
5. **Real states on every page:** skeleton while loading, error with Retry, empty state with the primary action (not the generic "No results found"), and "no matches — clear filters" when filters hide everything.
6. **Destructive or outward-facing actions** (send, publish, lock, delete) get one standard confirm with an accurate summary, or an Undo toast. Today there are three different confirm components and many actions with none.
7. **One name per thing,** sentence case: Employee (not User), Add/Remove (not Map/Unmap), Leave, Task, Organisation.
8. **One URL per page.** Aliases become redirects.

---

## Part B — Cross-module changes (biggest impact)

### B1. One "Approvals" inbox [Simplify + Broken]
Today approvals are spread over three inconsistent flows: leave (inline in admin only), reimbursements (4 clicks via an "Edit" drawer), attendance corrections (**no admin UI at all**). Timesheets, offers are separate again.
- Build one **Approvals** page with tabs: Leave · Attendance corrections · Reimbursements · Timesheets · Offers. Inline approve/reject + bulk.
- Dashboard "Approval requests" card links into it (today "View all" always goes to leave, and "Attendance corrections" links to `/attendance/daily`, which has no corrections UI — `features/dashboard/hooks/useDashboard.ts:120-128`).
- Managers in the **employee app** get a "Team requests" view — `usePendingApprovals` exists but is never used (`features/leave-management/hooks/useLeaveRequests.ts:27`).

### B2. Navigation and URLs [Broken + Simplify]
- **Admin menu paths with no route.** `brello_server/src/seeds/update-module-paths.ts` sets Leave → `/leave/requests`, `/leave/balances`, and Audit → `/audit`; the webapp routes are `attendance/requests`, `attendance/balance`, `audit-logs`. If that script has run, those menu items hit the 404. Align them (prefer `/leave/*`, `/audit`).
- **Leave lives in three places** (Organisation → leave-config, Attendance → requests/balance, Attendance → holidays). Make one **Leave** area: Requests (default) · Balances · Holidays · Settings.
- **Duplicate routes** → keep one, redirect the rest: letters (`letters/me`, `employee-letters`, `hr-letters`), payslips (`payslips/me`, `payslip`, `payroll/payslips`), `holiday`/`holidays/me`, `policy`/`policies/me`, `attendance`/`attendance/me`.
- **Support:** `support/feedback`, `support/report`, `support/tickets` all render the same page → one "Help & support" page with a type picker.
- **404** is a bare `<div>404 Not Found</div>` (`routes/index.tsx:82`) → real page with "Go to dashboard".
- **Header:** the gear icon goes to `/profile` (same as "My profile") — remove or point at real settings. Add a search button in the header and support ⌘K (search is only in the sidebar and disappears when it's collapsed). Keep the bell's unread badge on small screens.
- **App switcher** does a full reload and always lands on the app home — keep the user's place where possible.

### B3. "Projects" means two different things [Decide]
Client-billing projects + timesheets (`/project/*`, `/timesheet/me`) and WORK projects (`/work/*`) are separate systems; WORK tasks also have their own time log. Users can log hours in two places.
- Recommended: rename the old module **"Clients & Timesheets"** so "Projects" means WORK only; feed WORK time logs into timesheets; add an optional Client on WORK projects.

### B4. Offers + Letters = one "Documents" experience [Decide]
They share templates but have separate numbering prefixes, signatory settings, PDFs and histories; offer letters don't show in Issued Letters.
- Recommended: one **Documents** area — Templates (shared, filtered by type) · Issued (offers + letters) · Settings (one prefix/signatory model). Offers stay as the candidate workflow.
- Also decide: the offer module still shows "Required onboarding documents" (settings tab, offer detail card, portal upload) although that feature was moved to Recruitment v2 in July. Hide it?

### B5. Shared building blocks
- Standardise: one Button (payroll uses `common/Button`, billing/access use `ui/Button` or hand-styled `<button>`), one Loader, one confirm dialog, one `MultiSelect` with search for people/departments.
- List pages: always-visible row checkboxes with an action bar, instead of the separate "multi-select mode" toggle (`ListControls`).
- Department and Designation pages are near-copies that have drifted (pagination, permissions, deactivate rules) → one shared "master list" page.

---

## Part C — Module by module

### 1. Home / Dashboard
- [Simplify] **Setup guide at the top** until setup is done (it's at the bottom today); remember dismissal (only minimise is saved); same step order as the Welcome screen.
- [Simplify] **Employee home: add quick actions** (Apply leave, Log time, Claim expense) and a "My requests" card. Today it's birthdays/holidays/new hires only.
- [Simplify] Announcement card shows only a count → show the 2–3 latest titles.
- [Broken] Payroll stat shows "₹0" to people without payroll permission; labelled "This month" but shows the latest run → hide when not permitted, label "Last payroll run".
- [Simplify] Remove the decorative scene banner; use the space for today's info.
- [Simplify] Clock-out on a single click → short Undo toast.

### 2. Employees
- [Broken] **"Add New Employee" on the empty directory does nothing** — the wizard is only rendered in the non-empty branch (`pages/Employee/Directory/EmployeeDirectoryPage.tsx:273-292`). A new company can't add its first employee from there.
- [Broken] **Reporting manager is required with no "None"** (`steps/EmploymentDetailsStep.tsx:22`) → the first employee/CEO can't be saved.
- [Simplify] **Add employee: 8 steps, 30+ fields → one "Quick add" screen** (name, email, department, designation, manager, joining date → Invite). Payroll, documents, education, experience, assets become "Complete profile" sections, partly self-service.
- [Simplify] **Edit one field = walk the 8-step wizard from step 1** → inline edit per card on the profile page (as Organisation profile already does). Add an Edit button to the profile.
- [Simplify] Profile header's main button is a primary "Offboard employee" → primary = Edit, Offboard in "⋯" as danger.
- [Simplify] Remove duplicates: "Employment date" + "Date of joining" (both required) → one; "Completion date" + "Completion year" → year.
- [Simplify] Filter Designation by chosen Department.
- [Broken] Dead "Other documents → + Add" button; "Save draft" saves nothing; Review always says "Docs uploaded"; edit mode says "Changes saved!" before saving.
- [Simplify] Row click → profile; pass `isLoading` to the table; add Department/Designation/Location filters.
- [Broken] Delete confirm promises "can be undone by an administrator" — no restore exists. Fix copy or offer Deactivate.
- [Simplify] Abandoned "Add" attempts leave Pending draft employees and the wizard silently resumes the last one → ask "Continue draft / Start new".
- [Simplify] **My profile:** admin and self views are two different designs → one layout with permission-based editing. Add forms always expanded → behind "+ Add". Delete education/experience/document has no confirm. Emergency contacts can't be edited or removed.

### 3. Organisation: profile, departments, designations, company structure
- [Broken] Org profile has no permission check — Edit and logo upload shown to view-only users.
- [Simplify] Org profile: use the org name as the page title (today two stacked titles); fold the read-only "Platform info" card into the header; error state needs Retry.
- [Broken] Department/Designation detail pages find the record in the first 100 rows → "undefined Department" while loading or past 100. Fetch by id.
- [Broken] "Export all" exports only the current page.
- [Broken] Activate confirm text always says "Deactivate…". Designation's "cannot deactivate (has members)" rule never fires. Designation labels render "Name**".
- [Simplify] Add department: auto-generate Code from name, default the icon.
- [Simplify] "Add employees" dialog lists everyone, then rejects anyone already in any department → hide members, show current department, allow Move. Rename "Map/Unmap users" → "Add/Remove employees".
- [Simplify] Company structure: person panel needs "Open profile" and "Change manager" (today restructuring = 8-step wizard). Error shows the empty state; empty state has no button.

### 4. Attendance
- [Broken] **No admin screen to approve attendance corrections**, yet payroll says "Resolve corrections before processing" → see B1.
- [Simplify] Employees can only correct auto-checkout days → "Fix this day" on any absent/late/missed-checkout row, times pre-filled, reason only.
- [Broken] Daily view: Filter, Sort, Export and row "⋮" buttons do nothing (`DailyPreviewPage.tsx:191-199,263`).
- [Simplify] Daily view: make stat cards clickable filters; also show "On leave" and "Missed checkout" (API returns them). Add error state; use `PageHeader`.
- [Simplify] Manual entry: pre-fill the selected date and the shift times (today date empty, checkout defaults to 17:35).
- [Simplify] **Setup: 4 numbered tabs + 3 modals → one "Attendance policy" drawer** (shift, weekly offs, rules, applies-to). Seed a default "9–6, Sat/Sun off" policy so new orgs need zero setup.
- [Simplify] Shift form 8 fields → derive full-day hours from start/end; grace, auto-checkout, half-day under Advanced.
- [Simplify] Weekly off: Saturday is controlled in two places → keep one.
- [Simplify] My attendance: corrections as a status chip on the row instead of a third tab; single month picker.
- [Simplify] Delete the unrouted "Geo fencing — Under development" page.

### 5. Leave
- [Broken] Leave requests subtitle is hard-coded: "You have 7 Pending Leave Requests" (`pages/attendance/LeaveRequestsPage.tsx:12`).
- [Simplify] Admin list: default to **Pending**, status chips; remove the dead Filters button and the ⌘/ hint that does nothing; bulk approve; row click opens details; undo toast after approve.
- [Simplify] Review modal: show "Balance after approval" and "Others off on these dates".
- [Simplify] Employee: remove the Draft step (one "Apply" button); clicking a balance card opens Apply with that type selected.
- [Simplify] Leave settings: drop the "Total leave" field that must equal the sum of types — show the sum read-only. Half-day is both a global rule and a per-type flag → keep per-type. Confirm before removing a type in use.
- [Broken] Admin balance modal shows 2.5 days as "02 Days".
- Code: merge `features/leave` and `features/leave-management` (three copies of the balance API/hooks).

### 6. Holidays
- [Broken] The "Active" toggle can't deactivate — it always activates → "Set as active" button + Active badge.
- [Simplify] Holidays can't be edited (delete + re-add) → add Edit.
- [Simplify] Default to list view; in calendar view, clicking a date opens Add with that date.
- [Simplify] New calendar: default name "Holidays {year}", copy previous year by default, derive colour from type (drop the colour field).
- [Simplify] Move "Delete calendar" into "⋯". Remove the hard-coded Indian flag.
- [Simplify] Employee page: ‹ year › stepper, no search box, highlight the next holiday; correct empty text when filters hide all.

### 7. Policies
- [Broken] Required "Policy icon" field is never saved — remove it.
- [Simplify] Create: 2 steps + success modal → one drawer + toast with "View".
- [Simplify] "Edit" opens the view dialog, then needs another Edit click; edit can't change type/description → open straight into edit with all fields.
- [Simplify] Deactivate has no confirm and no way back / no visible status → Inactive badge + toggle.
- [Simplify] Employees: read-only list, row click opens, no sort dropdown. Admins: visible "Manage categories" (rename is a hidden double-click today).

### 8. Reimbursement
- [Broken] Admin search only searches the current page.
- [Simplify] Approving = pencil → "Edit" drawer → status dropdown → Save (4 clicks) → inline Approve / Reject (with reason) / Mark paid, bulk actions, drawer renamed "Review".
- [Simplify] Default to Pending; chips Pending / Approved (unpaid) / Paid / Rejected. Remove the "Pending" option that silently does nothing.
- [Simplify] Employee: merge Status + Payout filters into one chip row; claim date defaults to today; drag-and-drop receipts; optional category.
- [Simplify] Show an attachment indicator in the admin list.

### 9. Payroll
- [Broken] **"Lock run" publishes payslips to everyone, can't be undone, and has no confirm** (`pages/payroll/PayrollRunDetailPage.tsx:287-296`) → rename "Approve & publish payslips" + confirm with period, headcount, total net pay.
- [Simplify] **Run payroll as one guided stepper:** Review → Fix exceptions → Approve & publish → Mark paid, one primary button per step (today up to 5 state-dependent header buttons, ~8 clicks, 2 modals). Possibly merge "Prepare roster" into "Calculate payroll" [Decide — needs backend check].
- [Simplify] Blocking errors ("Assign salary structures…") don't list or link the employees → list them, "Needs attention" filter, fix salary in a side drawer from the row. Same for attendance warnings (link to the corrections queue).
- [Simplify] Adjustments need a manual reprocess via an unlabeled icon → reprocess automatically on "Done". Confirm before deleting an adjustment.
- [Broken] Every row's reprocess button spins when one is reprocessing. Missing/failed run = spinner forever. Empty employee table has no empty state.
- [Simplify] "New payroll run" modal → one button "Run payroll for <next month>", period picker secondary.
- [Simplify] One status vocabulary everywhere: Draft → Calculated → Published → Paid (today: draft/completed/locked, Disbursed/Pending, pending/processed/error, Finalized/Paid).
- [Simplify] One name for the salaries page ("Payroll List" vs "Employee Salaries" button).
- [Simplify] **Salary assignment:** drop the Components multiselect (template defines them) and the manual Calculate button (auto-preview) → template + CTC + date. Editing should pre-fill the current template. Delete unused `AssignSalaryModal` / `DryRunModal`.
- [Simplify] **Payroll settings:** one save model (today header Save covers only 2 of 4 sections); open only the first incomplete section; "Pay employees on [last working day ▾]" with cutoff under Advanced; PF toggle first, statutory values behind "Customise"; plain-language component form; empty state for templates ("Create from standard template").
- [Simplify] **My payslips:** 6 summary cards → one "Latest payslip — Month · ₹net · Download" card; download as a named file (not `window.open` after an async call); "Finalized" → "Published/Paid".

### 10. Offers (candidates, wizard, approvals, analytics, settings)
- [Broken] Editing an offer: Back on step 2 leads to an empty screen (`pages/offer-management/OfferCreatePage.tsx:268,279`).
- [Broken] Starting "Create offer" without a candidate restores the last draft — possibly another candidate's (single localStorage key).
- [Simplify] **5-step wizard → 2 screens:** "Offer" (candidate, position, type, joining date, CTC; probation/notice/location/policies under More options) and "Review & send" (the actual letter, rendered).
- [Simplify] Pre-fill: position from the candidate, probation/notice from org defaults, auto-select the template when there's one; calculate the salary breakdown automatically (today skipping "Preview" sends an offer with no breakdown).
- [Simplify] Remove the confusing "Custom offer letter (optional override)" editor that says the template is optional — offer "Edit text for this offer" instead.
- [Simplify] Offer detail: one state-driven primary button, rest in "⋯"; **confirm before Send/Resend** (one click emails the candidate today); "View letter" and "Copy candidate link" on Overview.
- [Simplify] Show approval status (who must approve, where it's stuck) and let admins configure the approval chain — fields exist but no UI uses them. Approvers: expand the card or side drawer instead of the full page; Back returns to the queue.
- [Simplify] Candidates: after adding one, offer "Create offer now"; rename "Pending generation" → "No offer yet"; empty state in wizard step 1 needs a button.
- [Simplify] Settings: 3 tabs for ~7 fields → one page (and see B4).
- [Simplify] Analytics: same data charted twice, percentages don't add to 100%, all-time number with a week-on-week trend → 4 KPIs, one funnel (Sent → Viewed → Accepted → Joined), date range, clickable counts.

### 11. Candidate offer portal (public)
- [Simplify] Show the **employer's** name/logo, not "Brello · Offer Management".
- [Simplify] Make the letter the main content; "allow download" should only control download, not viewing.
- [Simplify] Sticky Accept / Request changes / Decline bar on mobile; "Respond by" date at the top.
- [Broken] Shows internal statuses ("This offer is **synced**").
- [Simplify] Decline: quick-pick reasons + optional comment. Accept confirm restates CTC and joining date. Separate "expired" from "invalid link".

### 12. Letters
- [Simplify] Setup opens on Settings with Templates last → Templates first/default, tab in the URL (the editor's back button lands on the wrong tab).
- [Simplify] New org must create a category before any template → seed categories or make it optional; add "Save & publish"; empty pickers link to "Create a template".
- [Simplify] Offer wizard lists every template (experience, relieving letters too) → filter by type.
- [Simplify] Template editor: all paragraphs then all bullets → one reorderable block list.
- [Simplify] Generate letter: 3 steps where step 1 is one dropdown → employee + template on one screen; missing-field warnings link to where to fix; "Generate another" on success.
- [Simplify] Issued letters: flat list newest-first with row actions (today grouped by employee, 3 clicks to view one).
- [Simplify] Default signatory set in two places → one. Date format free text → dropdown with live example. One verb: "Issue letter" / "Issued".
- [Simplify] **My letters:** title as the headline (not the letter number); "Needs your acknowledgement" section on top; Acknowledge as a labelled button inside the preview. Error state (today a failure shows "No letters yet").

### 13. Clients, projects and timesheets (see B3)
- [Simplify] **Projects page has no "New project" button** — only possible from inside a client → add it with a Client picker, also in the empty state.
- [Simplify] Admin timesheet opens on "My timesheet" → open on **Team approvals**; bulk approve; readable statuses; merge "Submitted" and "Pending approval".
- [Simplify] Logging time: enter hours directly (start/end optional), "Submit for approval" inside the entry form instead of drafts + separate submit, remember the last project.
- [Simplify] Filter bar: keep search + project; dates (duplicating the calendar) into "More filters".
- [Simplify] Add project: 3 tabs → Name + Type; team and contract later on the detail page. Detail page needs Edit / Add member / Change status; drop the fake truncated-UUID id.
- [Simplify] Add client: only Name required (today 5 required fields). Client detail: stats from the API (today from the current page of 10), Edit client button, real status badge, lucide icons instead of emoji.

### 14. Announcements
- [Simplify] **"Create" publishes to everyone immediately** (default "Publish immediately") with no confirm, while the small row action does confirm → split button "Publish now / Schedule… / Save draft" + audience summary ("Sends to 142 people by email + push").
- [Simplify] Location audience is free text ("IDs / names, comma-separated") → searchable picker, same as departments/employees.
- [Simplify] Admin list: status tabs, row click → preview, "⋯" with valid actions only (today 4 icons, mostly disabled).
- [Simplify] Employees: card feed with unread/pinned on top instead of a data table.

### 15. Access (users, roles, permissions)
- [Simplify] **Giving access takes 3 pages and ~10 clicks** → one Role page with Details · Permissions · Members; after creating a role, go straight to its permissions; Description optional.
- [Simplify] Rename "Add user" → "Grant access"; also assign roles from the employee profile. Show role descriptions / "can: …" summary in the picker.
- [Broken] Switching role on the Permissions page discards unsaved changes silently → warn or auto-save.
- [Simplify] Remove the redundant App picker on Permissions. Use the shared Button.

### 16. Billing
- [Simplify] **Upgrade = 3 screens with no price confirm** (generates an invoice immediately) → confirm sheet with plan, seats, prorated amount incl. GST, "Pay ₹X" straight to checkout. Renew banner also creates an invoice without confirm.
- [Simplify] Up to 3 stacked banners + a summary that repeats them → show only the most urgent one.
- [Simplify] Plan cards: monthly equivalent + annual saving; don't switch button style on hover.
- [Broken] Downgrade confirm depends on matching button text; "Switch to annual" skips it → typed action.
- [Simplify] Invoices: drop filler KPI cards (keep "Open balance — Pay now"); status filter All / Due / Paid; ask for billing profile at first payment; PDF as a real download. Add error states.

### 17. Notifications
- [Broken] "Mark all read" only appears under "Today" — nothing today = no way to clear → move it to the panel header.
- [Simplify] 5 filter tabs + Settings tab → All / Unread / Action needed; Settings behind a gear. Proper loader and "You're all caught up".

### 18. Help & support (feedback / report / tickets)
- [Simplify] One page, one "New request" button, type chosen in the form (see B2).
- [Simplify] Attach page URL and browser automatically; "Report a problem" in the profile menu opens right where the problem happened.
- [Decide] The same paths exist in admin (guarded) and employee (unguarded) routes — check employees don't hit an access wall.

### 19. Sign-up and login
- [Broken] Company logo chosen at setup is never sent (`features/auth/components/Lead/LeadForm.tsx:87-94`) → upload it or remove the field.
- [Simplify] Login page uses sign-up wording and has no "Create an account" link → "Log in to Brello" + link.
- [Simplify] OTP page always says "Login to your account", even in sign-up; add "Wrong email? Change it".
- [Simplify] Sign-up asks for first/last name, email, phone, then subdomain and industry (all required) → name + email, OTP; subdomain generated from the company name; phone and industry optional. Make Terms/Privacy real links.
- [Simplify] Welcome screen steps aren't clickable → deep links, or merge into the dashboard Setup guide.

### 20. Audit logs, integrations, search, assistant
- [Simplify] Audit: drop the 4 vanity stat cards (or make them filters); add "Clear filters"; show an "Activity" tab on employee/client/project records from the same data.
- [Simplify] Integrations has one page → move under Settings → Email until there are more.
- [Simplify] Assistant: quick prompts depend on the app (admin vs employee) and hide once chatting; consider "Ask Brello AI" inside search instead of a third floating entry point.

### 21. WORK (project management)
- [Simplify] Per-project **Simple board / Sprints** mode — hides backlog, sprints and story points for teams that don't use them [Decide — needs one new project field].
- [Simplify] Create task: title + assignee + due date + priority; the rest under "More options".
- [Simplify] Task drawer: always show Status, Assignee, Due, Priority; others only when set, behind "+ Add field"; status as the main control near the title; sub-items/links/attachments only when present.
- [Simplify] Tabs 7 → 4 (Board, List, Timeline, Docs) + "Reports"; Backlog only in Sprints mode. Inbox and Settings reachable from the project header.
- [Simplify] Merge Home and "My tasks" (my work first, projects below).
- [Simplify] Filter bar: search + "Me" + one sectioned Filter menu with saved views; active filters as removable chips; drop inline avatars.
- [Simplify] Board cards: title, avatar, due date, priority icon, blocked/flag by default; rest opt-in.
- [Simplify] Skip the resolution dialog for plain "Done"; Undo toast after delete; one word "Task" (not Issue/Work item).

---

## Part D — Suggested order

**Phase 0 — fix what's broken (small, low risk).** All [Broken] items above, especially: first-employee button, reporting manager "None", Lock-run confirm, attendance-corrections approval screen, menu paths/404, offer edit Back, hard-coded "7 pending", holiday toggle, mark-all-read, lost signup logo, unsaved permission changes.

**Phase 1 — the daily flows (most users, most often).** Approvals inbox (B1) · employee home quick actions · apply leave / claim expense / log time shortcuts · quick-add employee · inline profile editing · payroll run stepper · offer 2-screen wizard · WORK create form and drawer.

**Phase 2 — structure and naming.** Leave area, route clean-up, Help & support, Documents (B4), Clients & Timesheets rename (B3), one status vocabulary, shared building blocks (B5).

**Phase 3 — setup and settings.** Attendance policy drawer + defaults, payroll settings, letter templates, access roles page, billing upgrade flow, sign-up shortening, analytics/audit clean-up.

**Decisions needed before Phase 2:** B3 (Projects naming / time logging), B4 (Documents + onboarding-documents leftovers), WORK Simple/Sprints mode (server field), payroll "Prepare + Process" merge (server check).
