# CrewRail | RFP 2026 094 review, 28 December 2026

**Decision: hold client sign-off.** The frontend supports an internal synthetic walkthrough. The submitted technical proposal and approved scope were not verified. The O2i summary is insufficient to establish offered functionality. Page 65 restricts material additions in the demonstration. Have the proposal owner match each walkthrough step to the submitted response before showing it to ONTC.

## Evidence and limits

The local RFP supplied 82 extractable pages. The review used a page inventory, targeted clause checks, core and evaluation extracts from pages 49-62, and all entries on pages 77-82. This was not a line-by-line legal review. The audit used route definitions, a static page inventory, selected components, client contracts, previous integration findings and new synthetic tests. No backend changes were made.

[Matrix](RFP_COMPLIANCE_MATRIX.md) covers 20 must, 15 core and 10 optional entries. Before this pass 26 had partial evidence, six were externally blocked and three had no identified deliverable. The delivery plan and training guide move two service items to partial. Final counts are 28 partial, six blocked, one missing, ten optional and zero verified complete. Zero of 35 non-optional rows fully evidenced is an assurance result. Actual software completion remains unknown without an approved base scope, persistence evidence and acceptance tests.

## Findings in priority order

1. Duty decisions and calls. Edits now clear stale projection results, switching employees resets the tool, and invalid or duplicate periods cannot appear as valid limits. The manual target must match an explicitly eligible candidate. The supplied service contract only supports automatic calling. Recheck all limits, overrides and assignment conflicts on the service.
2. Access. Employee Quick View gates data requests and links separately for profile and duty permissions. Six client roles cover seven job labels. Confirm whether caller and dispatcher require separate server roles.
3. Usability. Responsive grid and control changes address 12 initial width failures. Automated checks cover page width, not every clipped element or WCAG criterion. The test runner now waits for its own Vite listener.
4. Service gaps. The existing inventory lists 136 unsupported functions alongside 44 documented operations. See [handoff](API_DOCUMENTATION.md). Verify leave availability, operational changes, notification delivery, report accuracy, rule versions and immutable change history against live records.
5. Optional work. No expansion modules added. Bidding, automated vacation, communication channels, external workforce interfaces and six expansion rows need proposal confirmation.

## Release evidence still required

Hosting, residency, support access, backup recovery, monitoring, performance, accessibility and independent security assurance remain open. Procurement must confirm insurance, WSIB clearance, supplier declarations, references, certification evidence, contract approvals, fees and service commitments. March 31, 2027 remains conditional on the [implementation gates](IMPLEMENTATION_PLAN.md). See [test evidence](TEST_REPORT.md) and [frontend audit](FRONTEND_AUDIT.md).
