# API handoff

[Contract mapping](API_ENDPOINT_MAPPING.md) covers 44 operations. [Missing API inventory](MISSING_BACKEND_APIS.md) lists client functions without matching operations. [Shared requirements](API_REQUIREMENTS.md) describe request headers, validation and errors. Validate response envelopes against a real staging service before accepting the mapping.

For each vacancy, fetch ranked candidates with explicit employee ID, eligibility, exclusions and evaluation timestamp. Manual calls need vacancy, employee, mode and retry key. The server must recheck eligibility and return a call ID or a conflict. Require a reason, actor and independent approval for authorized exceptions. Block hard stops. Record ordered attempts and outcomes. A stale decision must force refresh.

Scheduling needs versioned assignment reads and writes, time zone, job, employee, start/end, cancellation reason and conflict details. Revalidate changes on leave, delay and cancellation. Return the new version and affected schedules. Audit reads need actor, time, action, reason, record and before/after values.

For integrations agree a versioned schema, source owner, stable external IDs, record counts, rejection file and retry policy. Reconcile each batch before advancing. No ONTC connector formats are assumed.
