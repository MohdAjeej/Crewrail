# CrewRail — Roles & Permissions

> **Generated** by `node scripts/gen-role-permissions.mjs` from `src/lib/auth/permissions.ts` and `src/app/routes.tsx`.

## Principles

- **The backend is authoritative.** Permissions in the browser only decide what is shown or enabled. Every protected request is re-authorised by the backend; a 403 renders an *Access denied* state and a toast.
- Roles come from `GET /v1/auth/me`. If that response also lists permissions, they are used; otherwise the UI uses the role → permission table below.
- **Microsoft Entra ID** signs users in, but its token claims never grant a role in CrewRail. Users with several roles get the union of permissions.
- Employees only ever call `/v1/me/*` endpoints; the backend must scope those to the caller's identity.
- Sensitive data (`pii:view`, `qualifications:sensitive`) is masked unless the permission is present.
- Hard-stop compliance decisions can never be overridden from the UI, regardless of role.

## Roles

| Role | Description | Landing page |
|---|---|---|
| **System Administrator** (`ADMIN`) | Full configuration, users, integrations and audit | `/admin/dashboard` |
| **Crew Caller / Dispatcher** (`DISPATCHER`) | Live vacancies, eligible crew and crew calling | `/dispatcher/dashboard` |
| **Scheduler** (`SCHEDULER`) | Assignments, boards, templates and vacation | `/scheduler/dashboard` |
| **Supervisor** (`SUPERVISOR`) | Approvals, exceptions and overrides | `/supervisor/dashboard` |
| **Manager** (`MANAGER`) | Analytics, reports and performance | `/manager/dashboard` |
| **Railway Employee** (`EMPLOYEE`) | My schedule, calls, leave and bids | `/me` |

## Permission matrix

### Operations

| Permission | Meaning | System | Crew | Scheduler | Supervisor | Manager | Railway |
|---|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `dashboard:view` | View operational dashboards | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `ops:read` | View operational events | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `ops:write` | Record operational events | ✓ | ✓ |  | ✓ |  |  |
| `controlroom:access` | Use dispatcher control room | ✓ | ✓ |  | ✓ |  |  |
| `vacancies:read` | View vacancies | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `vacancies:write` | Create / cancel vacancies | ✓ | ✓ | ✓ | ✓ |  |  |
| `calls:read` | View crew calls | ✓ | ✓ |  | ✓ | ✓ |  |
| `calls:initiate` | Initiate crew calls | ✓ | ✓ |  |  |  |  |
| `calls:record` | Record call outcomes | ✓ | ✓ |  |  |  |  |
| `calls:override:request` | Request call overrides | ✓ | ✓ |  |  |  |  |
| `calls:override:approve` | Approve call overrides | ✓ |  |  | ✓ |  |  |
| `offline:access` | Offline continuity tools | ✓ | ✓ | ✓ | ✓ |  |  |

### Workforce

| Permission | Meaning | System | Crew | Scheduler | Supervisor | Manager | Railway |
|---|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `employees:read` | View employees | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `employees:write` | Create / edit employees | ✓ |  |  |  |  |  |
| `employees:import` | Import employees | ✓ |  |  |  |  |  |
| `pii:view` | View unmasked personal contact data | ✓ | ✓ |  | ✓ |  |  |
| `boards:read` | View crew boards | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `boards:write` | Manage crew boards | ✓ |  | ✓ |  |  |  |
| `seniority:read` | View seniority rosters | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `seniority:write` | Edit seniority | ✓ |  |  |  |  |  |
| `qualifications:read` | View qualifications | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `qualifications:write` | Manage qualifications | ✓ |  |  |  |  |  |
| `qualifications:verify` | Verify qualification evidence | ✓ |  |  | ✓ |  |  |
| `qualifications:sensitive` | View medical / sensitive qualifications | ✓ |  |  | ✓ |  |  |

### Planning

| Permission | Meaning | System | Crew | Scheduler | Supervisor | Manager | Railway |
|---|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `masterdata:read` | View master data | ✓ | ✓ | ✓ |  |  |  |
| `masterdata:write` | Manage master data | ✓ |  | ✓ |  |  |  |
| `schedule:read` | View schedules | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `schedule:write` | Create / modify assignments | ✓ |  | ✓ |  |  |  |
| `leave:read` | View leave | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `leave:write` | Record absence and leave for employees | ✓ | ✓ | ✓ | ✓ |  |  |
| `leave:approve` | Approve leave | ✓ |  |  | ✓ |  |  |
| `vacation:admin` | Administer vacation allocation | ✓ |  | ✓ | ✓ |  |  |
| `vacation:publish` | Publish / reverse vacation runs | ✓ |  |  | ✓ |  |  |
| `bidding:read` | View job bidding | ✓ |  | ✓ | ✓ | ✓ |  |
| `bidding:admin` | Administer bid cycles | ✓ |  | ✓ |  |  |  |
| `bidding:publish` | Approve & publish awards | ✓ |  |  | ✓ | ✓ |  |

### Compliance & time

| Permission | Meaning | System | Crew | Scheduler | Supervisor | Manager | Railway |
|---|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `dutyrest:read` | View duty & rest compliance | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `time:write` | Record duty time | ✓ | ✓ |  |  |  |  |
| `rules:read` | View business rules | ✓ |  |  | ✓ | ✓ |  |
| `rules:write` | Draft business rules | ✓ |  |  |  |  |  |
| `rules:simulate` | Simulate business rules | ✓ |  |  | ✓ |  |  |
| `rules:approve` | Approve / schedule rules | ✓ |  |  | ✓ | ✓ |  |
| `attendance:read` | View attendance, mileage & overtime | ✓ |  | ✓ | ✓ | ✓ |  |
| `attendance:write` | Enter / correct time | ✓ |  |  |  |  |  |
| `attendance:approve` | Approve time records | ✓ |  |  | ✓ |  |  |
| `payroll:export` | Payroll export | ✓ |  |  |  | ✓ |  |
| `approvals:read` | View approval queue | ✓ |  |  | ✓ | ✓ |  |
| `approvals:decide` | Decide approvals | ✓ |  |  | ✓ | ✓ |  |

### Insight

| Permission | Meaning | System | Crew | Scheduler | Supervisor | Manager | Railway |
|---|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `reports:read` | View reports | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `reports:write` | Build / save reports | ✓ |  |  |  | ✓ |  |
| `reports:export` | Export reports | ✓ |  |  |  | ✓ |  |
| `audit:read` | View audit logs | ✓ |  |  | ✓ | ✓ |  |

### Administration

| Permission | Meaning | System | Crew | Scheduler | Supervisor | Manager | Railway |
|---|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `admin:users` | Manage users | ✓ |  |  |  |  |  |
| `admin:roles` | Manage roles & permissions | ✓ |  |  |  |  |  |
| `admin:settings` | Organisation settings | ✓ |  |  |  |  |  |
| `admin:notifications` | Notification management | ✓ |  |  |  |  |  |
| `privacy:admin` | Privacy administration | ✓ |  |  |  |  |  |
| `integrations:read` | View integrations | ✓ |  |  |  | ✓ |  |
| `integrations:admin` | Configure integrations | ✓ |  |  |  |  |  |

### Motor coach (optional)

| Permission | Meaning | System | Crew | Scheduler | Supervisor | Manager | Railway |
|---|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `coach:read` | View motor coach operations | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `coach:write` | Manage motor coach operations | ✓ | ✓ | ✓ |  |  |  |

### Rail safety (optional)

| Permission | Meaning | System | Crew | Scheduler | Supervisor | Manager | Railway |
|---|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `safety:read` | View rail safety records | ✓ | ✓ |  | ✓ | ✓ |  |
| `safety:report` | Report safety occurrences | ✓ | ✓ |  | ✓ |  |  |
| `safety:manage` | Manage incidents, investigations and actions | ✓ |  |  | ✓ |  |  |

### Regulatory compliance (optional)

| Permission | Meaning | System | Crew | Scheduler | Supervisor | Manager | Railway |
|---|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `regulatory:read` | View regulatory certificates | ✓ |  | ✓ | ✓ | ✓ |  |
| `regulatory:write` | Manage regulatory certificates | ✓ |  |  | ✓ |  |  |

### Training (optional)

| Permission | Meaning | System | Crew | Scheduler | Supervisor | Manager | Railway |
|---|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `training:read` | View training records | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `training:write` | Manage training records | ✓ |  |  | ✓ |  |  |

### Workforce groups (optional)

| Permission | Meaning | System | Crew | Scheduler | Supervisor | Manager | Railway |
|---|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `groups:read` | View other workforce groups | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `groups:write` | Schedule other workforce groups | ✓ |  | ✓ |  |  |  |

### Advanced analytics (optional)

| Permission | Meaning | System | Crew | Scheduler | Supervisor | Manager | Railway |
|---|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `analytics:read` | View advanced workforce analytics | ✓ |  |  | ✓ | ✓ |  |
| `analytics:plan` | Create planning scenarios | ✓ |  |  |  | ✓ |  |

### Self-service

| Permission | Meaning | System | Crew | Scheduler | Supervisor | Manager | Railway |
|---|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `self:read` | Self-service: view own data |  |  |  |  |  | ✓ |
| `self:write` | Self-service: submit requests |  |  |  |  |  | ✓ |

## Route access

A route is visible when the user holds **any** of the listed permissions.

| Route | Required permission(s) | System | Crew | Scheduler | Supervisor | Manager | Railway |
|---|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `/admin/dashboard` | `admin:settings` | ✓ |  |  |  |  |  |
| `/dispatcher/dashboard` | `controlroom:access` | ✓ | ✓ |  | ✓ |  |  |
| `/scheduler/dashboard` | `schedule:write` | ✓ |  | ✓ |  |  |  |
| `/supervisor/dashboard` | `approvals:decide` | ✓ |  |  | ✓ | ✓ |  |
| `/manager/dashboard` | `reports:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/employees` | `employees:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/employees/:id` | `employees:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/master` | `masterdata:read` | ✓ | ✓ | ✓ |  |  |  |
| `/master/:entity` | `masterdata:read` | ✓ | ✓ | ✓ |  |  |  |
| `/boards` | `boards:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/boards/:id` | `boards:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/seniority` | `seniority:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/qualifications` | `qualifications:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/scheduling` | `schedule:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/control-room` | `controlroom:access` | ✓ | ✓ |  | ✓ |  |  |
| `/operations` | `ops:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/operations/:tab` | `ops:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/vacancies` | `vacancies:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/vacancies/:id` | `vacancies:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/calling` | `calls:read` | ✓ | ✓ |  | ✓ | ✓ |  |
| `/calling/:id` | `calls:read` | ✓ | ✓ |  | ✓ | ✓ |  |
| `/duty-rest` | `dutyrest:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/duty-rest/exceptions` | `dutyrest:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/duty-rest/:employeeId` | `dutyrest:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/rules` | `rules:read` | ✓ |  |  | ✓ | ✓ |  |
| `/rules/new` | `rules:write` | ✓ |  |  |  |  |  |
| `/rules/:id` | `rules:read` | ✓ |  |  | ✓ | ✓ |  |
| `/rules/:id/edit` | `rules:write` | ✓ |  |  |  |  |  |
| `/leave` | `leave:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/vacation` | `vacation:admin` | ✓ |  | ✓ | ✓ |  |  |
| `/attendance` | `attendance:read` | ✓ |  | ✓ | ✓ | ✓ |  |
| `/bidding` | `bidding:read` | ✓ |  | ✓ | ✓ | ✓ |  |
| `/bidding/:id` | `bidding:read` | ✓ |  | ✓ | ✓ | ✓ |  |
| `/approvals` | `approvals:read` | ✓ |  |  | ✓ | ✓ |  |
| `/reports` | `reports:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/reports/builder` | `reports:write` | ✓ |  |  |  | ✓ |  |
| `/reports/forecast` | `reports:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/reports/:key` | `reports:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/admin/users` | `admin:users` or `admin:roles` | ✓ |  |  |  |  |  |
| `/admin/notifications` | `admin:notifications` | ✓ |  |  |  |  |  |
| `/admin/organization` | `admin:settings` | ✓ |  |  |  |  |  |
| `/admin/audit` | `audit:read` | ✓ |  |  | ✓ | ✓ |  |
| `/admin/privacy` | `privacy:admin` | ✓ |  |  |  |  |  |
| `/integrations` | `integrations:read` | ✓ |  |  |  | ✓ |  |
| `/integrations/:key` | `integrations:read` | ✓ |  |  |  | ✓ |  |
| `/offline` | `offline:access` | ✓ | ✓ | ✓ | ✓ |  |  |
| `/data-exports` | `reports:export` | ✓ |  |  |  | ✓ |  |
| `/service` | `authenticated` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `/me` | `self:read` |  |  |  |  |  | ✓ |
| `/me/schedule` | `self:read` |  |  |  |  |  | ✓ |
| `/me/calls` | `self:read` |  |  |  |  |  | ✓ |
| `/me/board` | `self:read` |  |  |  |  |  | ✓ |
| `/me/duty-rest` | `self:read` |  |  |  |  |  | ✓ |
| `/me/leave` | `self:read` |  |  |  |  |  | ✓ |
| `/me/vacation` | `self:read` |  |  |  |  |  | ✓ |
| `/me/bids` | `self:read` |  |  |  |  |  | ✓ |
| `/me/notices` | `self:read` |  |  |  |  |  | ✓ |
| `/me/profile` | `self:read` |  |  |  |  |  | ✓ |
| `/me/rest` | `self:read` |  |  |  |  |  | ✓ |
| `/me/availability` | `self:read` |  |  |  |  |  | ✓ |
| `/me/qualifications` | `self:read` |  |  |  |  |  | ✓ |
| `/me/privacy` | `self:read` |  |  |  |  |  | ✓ |
| `/motor-coach` | `coach:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/motor-coach/:tab` | `coach:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/safety` | `safety:read` | ✓ | ✓ |  | ✓ | ✓ |  |
| `/safety/:tab` | `safety:read` | ✓ | ✓ |  | ✓ | ✓ |  |
| `/regulatory` | `regulatory:read` | ✓ |  | ✓ | ✓ | ✓ |  |
| `/regulatory/:tab` | `regulatory:read` | ✓ |  | ✓ | ✓ | ✓ |  |
| `/training` | `training:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/training/:tab` | `training:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/workforce-groups` | `groups:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/workforce-groups/:tab` | `groups:read` | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `/analytics` | `analytics:read` | ✓ |  |  | ✓ | ✓ |  |
| `/analytics/:tab` | `analytics:read` | ✓ |  |  | ✓ | ✓ |  |
