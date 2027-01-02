# ONTC 2026 094 | Appendix E review

Source: local 82-page RFP, pp. 77-82. IDs follow printed order. M must, C core, O optional. P = PARTIALLY COMPLETE (client evidence only), B = BLOCKED BY EXTERNAL DEPENDENCY, N = NOT IMPLEMENTED in supplied workspace, O = OPTIONAL / OUT OF BASE SCOPE pending confirmation. No server source, database evidence, executed proposal or base-price schedule was verified for any row. Availability and proposal/base inclusion remain unknown throughout. Official codes S standard, C configurable, X customization, T third party, R roadmap, N unavailable require supplier confirmation. Pending means unanswered.

|ID|Page|Category|Priority|Requirement|Client evidence or owner|Status|Gap and acceptance action|Test evidence|Availability|Proposal/base|
|---|---|---|---|---|---|---|---|---|---|---|
|1|77|1.1|M|Employee profile and dated seniority|employees|P|Persist changes and expose dated history|Edit validation|Pending|Pending|
|2|77|1.1|M|Boards, pools, jobs, trains, yards and terminals|boards/master-data|P|Add board edits, pool and master lists|Unverified|Pending|Pending|
|3|77|1.1|C|Vacancies, replacements and exceptions|vacancies|P|Enable cancellation, replacement and escalation|Unverified|Pending|Pending|
|4|77|1.1|O|Multi-position collective bids|bidding|O|Confirm optional allocation criteria|Unverified|Pending|Pending|
|5|78|1.1|M|Automatic and manual calls in eligibility order|calling|P|Confirm employee targeting and advance contract|Client contracts only, no live manual call|Pending|Pending|
|6|78|1.1|M|Reasoned overrides, approval and audit|calling/approvals|P|Verify persisted reason, actor and hard stops|Hard stop|Pending|Pending|
|7|78|1.1|O|Email, SMS, app or voice|admin|O|Confirm providers and receipts|Unverified|Pending|Pending|
|8|78|1.2|M|Configurable 24h, 7d and 28d duty windows|duty-rest|P|Verify stored shifts and effective limits|Invalid periods and projection edits pass|Pending|Pending|
|9|78|1.2|C|Seniority, eligibility, mileage, overtime, leave and order|rules|P|Validate configured decisions and reconciliation|Unverified|Pending|Pending|
|10|78|1.2|O|Switchable vacation allocation by terminal and seniority|leave|O|Confirm scope and settings API|Unverified|Pending|Pending|
|11|78|1.2|C|Certification expiry and assignment exclusion|qualifications|P|Enforce eligibility atomically|Unverified|Pending|Pending|
|12|79|1.2|C|Effective dates and rule versions|rules|P|Provide revision history and scheduling|Unverified|Pending|Pending|
|13|79|1.3|M|Worked, order, on/off times, attendance, absence and leave|attendance/leave|P|Connect attendance history and updates|Unverified|Pending|Pending|
|14|79|1.3|C|Availability, vacancies, assignments and exceptions|dashboards|P|Reconcile figures against records|Vacancy error|Pending|Pending|
|15|79|1.3|M|Call logs, compliance, forecasts and historical schedules|reports|P|Supply non-call datasets|Unverified|Pending|Pending|
|16|79|1.3|C|Ad hoc reporting and scheduled exports|reports|P|Implement saved queries and export jobs|Unverified|Pending|Pending|
|17|79|2|C|Role-based interfaces|auth|P|Verify caller and dispatcher mapping with ONTC|Role landing and denial checks pass|Pending|Pending|
|18|79|2|C|Schedules, assignments, notices and acknowledgements|self-service|P|Provide inbox and assignment acknowledgements|Leave sheet|Pending|Pending|
|19|79|2|M|Mobile and browser support|app/shell|P|Validate device matrix beyond Chrome|Layout sweeps and Pixel 7 pass|Pending|Pending|
|20|79|2|C|Training or sandbox|mocks|B|Provision isolated environment|Unverified|Pending|Pending|
|21|80|2|M|Fallback and continuity|offline|P|Approve manual process and rehearse recovery|Offline write guard passes|Pending|Pending|
|22|80|3.1|M|Entra SSO and roles|lib/auth|P|Exercise tenant MFA, expiry and revocation|Unverified|Pending|Pending|
|23|80|3.1|C|Secure APIs or managed files|lib/api|P|Verify HTTPS and response schemas|Unverified|Pending|Pending|
|24|80|3.1|O|HR, attendance, leave and payroll exchange|integrations|O|Agree source formats and owners|Unverified|Pending|Pending|
|25|80|3.1|C|Monitoring, reconciliation, retries and errors|integrations|P|Provide transaction state and retry controls|Unverified|Pending|Pending|
|26|80|3.2|M|SaaS environments including DR|Infrastructure|B|Supply environment evidence|Unverified|Pending|Pending|
|27|80|3.2|M|Availability and maintenance windows|Service owner|B|Agree SLA and notices|Unverified|Pending|Pending|
|28|80|3.2|M|Backups, RPO, RTO and DR exercise|Operations|B|Run measured restore|Unverified|Pending|Pending|
|29|80|3.2|C|Canadian residency|Privacy owner|B|Verify locations and support access|Unverified|Pending|Pending|
|30|80|3.3|M|Encryption, isolation and least privilege|lib/auth|P|Verify server authorization, isolation and keys|Unverified|Pending|Pending|
|31|81|3.3|M|Audit, vulnerability management, penetration test and incidents|admin|P|Verify immutable logs and independent assurance|Unverified|Pending|Pending|
|32|81|3.3|C|Retention, correction, deletion, access and breaches|admin|P|Connect privacy cases and holds|Unverified|Pending|Pending|
|33|81|3.3|C|Portability, return and secure destruction|Data owner|N|Exercise full export and certify deletion|Unverified|Pending|Pending|
|34|81|3.3|M|WCAG 2.1 AA|components|P|Complete keyboard, contrast and assistive technology review|Viewport checks only|Pending|Pending|
|35|81|4|M|Governance, risks and status|Delivery|P|Approve plan and owners|Guide drafted, execution unverified|Pending|Pending|
|36|81|4|C|Inventory, cleansing, migration and reconciliation|employees|P|Rehearse controlled import and reconciliation|Unverified|Pending|Pending|
|37|81|4|M|System, integration, security, performance and acceptance|e2e|P|Run live suites and obtain acceptance|108 unit and 24 browser tests pass|Pending|Pending|
|38|81|4|M|Role training and reusable guides|Delivery|P|Deliver training and validate competency|Guide drafted, execution unverified|Pending|Pending|
|39|81|4|M|Support channels, severity, response, restoration and escalation|Operations|B|Agree targets and run escalation exercise|Unverified|Pending|Pending|
|40|82|5|O|Motor coach|Expansion|O|Await scope|Unverified|Pending|Pending|
|41|82|5|O|Other workforce|Expansion|O|Await scope|Unverified|Pending|Pending|
|42|82|5|O|Safety investigations|Expansion|O|Await scope|Unverified|Pending|Pending|
|43|82|5|O|Additional regulatory module|Expansion|O|Await scope|Unverified|Pending|Pending|
|44|82|5|O|Training and competency module|Expansion|O|Await scope|Unverified|Pending|Pending|
|45|82|5|O|Advanced fatigue and forecasting|Expansion|O|Await scope|Unverified|Pending|Pending|
