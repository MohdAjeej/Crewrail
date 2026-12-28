# CrewRail | PPT content and speaker notes

Use the English headings and bullets on slides. The Hinglish notes are for the presenter. Project status comes from the 28 December 2026 integration report.

## 01 / CrewRail
### Railway workforce management for Ontario Northland

- Client organization — Ontario Northland Transportation Commission (ONTC)
- Developer — O2i–IRUS Software Corporation
- Frontend version 0.1.0 | 28 December 2026

**Bolne ke liye** — CrewRail ek web application hai jisme railway teams crew ki availability, duty status aur calling manage kar sakti hain. Main ek vacant shift ke example se iska workflow dikhaunga.

## 02 / Who can cover an open shift?

- A dispatcher needs to find a qualified employee who can take the duty.
- The decision depends on crew order, qualifications and rest status.
- Supervisors need a record of call outcomes and any exceptions.

**Bolne ke liye** — Maan lijiye subah 6 baje ki shift khaali hai. Sirf employee ka available hona kaafi nahi hai. Dispatcher ko eligibility aur rest status bhi dekhna hai.

## 03 / Project objectives

- Bring vacancy details, eligible candidates and calling into one workflow.
- Give employees direct access to schedules, leave requests and bids.
- Help managers review operations through dashboard figures and call logs.

**Bolne ke liye** — Goal hai ki dispatcher ko decision ke liye zaroori information ek jagah mile. Time saving ya cost reduction ka actual measurement abhi pending hai.

## 04 / Six roles and their responsibilities

| Role | Responsibility |
|---|---|
| Dispatcher | Find eligible crew and record calls |
| Scheduler | Plan assignments, crew boards and vacations |
| Supervisor | Review exceptions and approval requests |
| Employee | Check personal schedules, request leave and submit bids |
| Manager | Review performance and reports |
| System administrator | Manage configuration, integrations and audit access |

**Bolne ke liye** — Ye role design hai. Har role ki landing page alag hai. Kuch screens ke actions ke liye backend APIs abhi pending hain.

## 05 / From vacancy to call outcome

1. The dispatcher opens or creates a vacancy.
2. The application requests eligible crew from the backend.
3. The dispatcher reviews a candidate and starts an automatic call.
4. The dispatcher records the outcome.
5. A supervisor can review a permitted override request.

**Bolne ke liye** — Call ka result record karna aur final assignment confirm hona alag steps hain. Demo mein call outcome tak ka flow dikhayenge.

## 06 / Employee Quick View

- A side panel shows the employee’s name, number and craft.
- The panel retrieves duty status from the backend.
- Access permissions control whether the user sees the full phone number.

**Bolne ke liye** — Dispatcher vacancy screen chhode bina employee ki details dekh sakta hai. Agar duty data available nahi hai, toh usse safe assume nahi karte.

**Suggested screenshot** — Control Room with Employee Quick View open. Use synthetic employee details.

## 07 / Crew records and boards

- Staff can create employee records, import records in bulk and update seniority or qualifications.
- A terminal identifies an operating location. A crew board groups employees for crew selection.
- The API contract supports creating boards and adding members. Board editing and member removal still need endpoints.

**Bolne ke liye** — Board ki ordering ke liye product design mein FIFO, seniority aur rotation hain. Actual selection ka result backend se verify karna baaki hai.

## 08 / Duty, rest and operating rules

- Staff can record duty time and request an employee’s current status and projected limits.
- Authorized users can create, simulate and approve operating rules.
- The interface blocks overrides for mandatory stops and flags missing eligibility data.

**Bolne ke liye** — Simulation se team rule approve karne se pehle uska expected effect dekh sakti hai. Mandatory stop ko supervisor bhi UI se bypass nahi kar sakta.

## 09 / Employee self-service and leave

- Employees can view their schedules, request leave and acknowledge notices by ID.
- Reviewers can open pending leave requests and approve or deny them.
- Leave history, the leave calendar and the employee notice list still need API support.

**Bolne ke liye** — Employee apne account se request bhejta hai. Reviewer pending list mein us par decision leta hai. Personal data ka scope backend ko enforce karna hai.

## 10 / Bidding and vacation planning

- Staff can create a bidding cycle, preview results and publish them.
- Employees can submit bids through self-service.
- Vacation planners can create and publish an allocation run. Preference management and manual allocation remain pending.

**Bolne ke liye** — Bidding mein employee apni choice submit karta hai. Vacation allocation ek separate process hai. Dono ki API coverage alag hai.

## 11 / Reporting, audit and payroll

- Managers can review dashboard figures and export call logs as CSV files.
- Authorized users can search audit records by date and inspect read-only details.
- The integration contract covers payroll preview. Custom reports and integration retries remain pending.

**Bolne ke liye** — Call log se team outcomes review kar sakti hai. Payroll preview mein data check hota hai. Actual payroll processing ka claim nahi karenge.

## 12 / How the frontend works

**Diagram for the slide**

Role-specific React screen → Feature module → TanStack Query and Axios → Backend API

- React 18, TypeScript and Vite power the web application.
- React Router handles navigation. Zustand stores client state.
- Tailwind CSS and Radix UI provide interface components. FullCalendar and Recharts display schedules and charts.
- The backend supplies permissions, eligibility and duty calculations.

**Bolne ke liye** — Jab dispatcher employee select karta hai, frontend profile aur duty status fetch karta hai. Backend ke response se panel update hota hai. Is repository se database technology confirm nahi hoti.

## 13 / Access control and connectivity

- Microsoft Entra ID supports sign-in through MSAL. CrewRail reads application roles from `GET /v1/auth/me`.
- The interface masks restricted data. The backend must authorize protected requests.
- The app blocks writes while offline. Retry keys help prevent duplicate calls and imports.

**Bolne ke liye** — Login se identity milti hai, aur CrewRail API batati hai ki user kya kar sakta hai. Microsoft login ka live test tenant aur HTTPS backend milne par hoga.

## 14 / API integration status

| Measure | Reported result |
|---|---|
| Endpoints in the supplied Postman collection | 44 |
| Endpoints implemented in the frontend | 44 of 44 |
| Endpoints exercised against a local test server | 43 of 44 |
| Screen functions without an API endpoint | 136 |
| Real backend verification | Pending |

**Bolne ke liye** — 44 ka count supplied API collection ka hai. 136 ka count un UI functions ka hai jinke endpoints missing hain. In dono se project completion percentage calculate nahi kar sakte. Local test mein roles endpoint use nahi hua kyunki koi screen usse call nahi karti.

## 15 / What testing established

- All 106 unit and contract tests passed.
- All 21 browser tests passed across six roles using mock data.
- TypeScript and ESLint reported no errors. The production build succeeded.
- The real backend was unreachable, so live responses and Microsoft sign-in remain unverified.

**Bolne ke liye** — Ye 28 December ki report ke results hain. Local server ne request format check kiya tha. Real data ke saath business decisions aur responses abhi validate karne hain.

## 16 / Priorities before rollout

1. Connect to an HTTPS backend and configure the Microsoft tenant.
2. Validate sign-in, role restrictions, crew eligibility and call outcomes with test accounts.
3. Prioritize missing APIs for scheduling, attendance, administration and approvals.
4. Pilot the dispatch workflow and measure time to fill vacancies, calls per vacancy and override frequency.

**Bolne ke liye** — CrewRail ka main workflow vacancy se call outcome tak hai. Agla milestone live backend ke saath end-to-end validation hai. Pilot mein metrics collect karne ke baad hi operational impact bata sakte hain.

## Demo plan | 90 seconds

| Time | Show | Point to explain |
|---|---|---|
| 0–15 s | Dispatcher dashboard | Identify an open vacancy |
| 15–35 s | Vacancy details | Review eligible crew |
| 35–55 s | Employee Quick View | Explain craft, duty status and privacy |
| 55–75 s | Mock calling screen | Record a simulated outcome |
| 75–90 s | Employee workspace | Show the personal schedule and leave form |

Use mock mode and synthetic records throughout. Label the demo as simulated. Avoid real calls and personal contact information.

## Likely presentation questions

**Why use a PWA?** Employees can access the web interface on mobile devices. Offline writes stay disabled.

**Who decides eligibility?** The backend supplies the decision. The frontend displays it and flags missing information.

**Is CrewRail production-ready?** The frontend build passed. Live integration, Microsoft sign-in and missing functions still need work.

**How would you measure success?** Compare pilot results with a baseline for similar shifts and terminals. Track the median time from vacancy creation to confirmed coverage and the number of calls per filled vacancy.

## Repository references

- [README](README.md) and [package manifest](package.json) for project identity, design scope and frontend dependencies
- [Role permissions](ROLE_PERMISSIONS.md) and [Employee Quick View](src/features/control-room/components/EmployeeQuickView.tsx) for access and UI behavior
- [Integration report](API_INTEGRATION_REPORT.md) for the dated test results and module limitations
- [Endpoint mapping](API_ENDPOINT_MAPPING.md) and [missing functions](MISSING_BACKEND_APIS.md) for detailed technical questions
