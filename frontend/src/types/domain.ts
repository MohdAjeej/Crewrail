/**
 * CrewRail domain models (frontend view-models).
 *
 * Fields marked "Postman" are present in the backend Postman collection today.
 * Every other field is a frontend proposal documented in API_REQUIREMENTS.md;
 * adapters in features/<module>/api.ts tolerate their absence.
 */

export type ISODate = string; // yyyy-MM-dd
export type ISODateTime = string; // ISO-8601 with offset, e.g. 2026-12-24T16:00:00Z
export type Id = string;

/** The backend did not supply this value. It must never be shown, or treated, as a normal or compliant state. */
export type Unknown = 'UNKNOWN';

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

// ─── Roles ─────────────────────────────────────────────────────────
export type RoleKey = 'ADMIN' | 'DISPATCHER' | 'SCHEDULER' | 'SUPERVISOR' | 'MANAGER' | 'EMPLOYEE';

// ─── Organisation ──────────────────────────────────────────────────
export type RecordStatus = 'ACTIVE' | 'INACTIVE';

export interface Terminal {
  id: Id;
  code: string; // Postman
  name: string; // Postman
  region?: string;
  timezone?: string;
  status?: RecordStatus;
  yardCount?: number;
  employeeCount?: number;
}

export interface Yard {
  id: Id;
  code: string;
  name: string;
  terminalId: Id;
  tracks: number | null;
  status: RecordStatus | Unknown;
}

export type TrainStatus = Unknown | 'SCHEDULED' | 'RUNNING' | 'DELAYED' | 'CANCELLED' | 'COMPLETED';
export interface Train {
  id: Id;
  number: string;
  symbol: string;
  name?: string;
  originTerminalId?: Id; // Postman
  destinationTerminalId?: Id; // Postman
  origin: string;
  destination: string;
  departureAt: ISODateTime;
  arrivalAt: ISODateTime;
  requiredPositions: string[];
  requiredQualifications: string[];
  status: TrainStatus;
  delayMinutes: number | null;
  cancellationReason?: string;
  daysOfOperation: string[];
}

export interface Job {
  id: Id;
  code: string;
  name: string;
  terminalId: Id;
  craft?: string; // Postman
  requiredQualifications: string[]; // Postman
  type: Unknown | 'ROAD' | 'YARD' | 'PASSENGER' | 'WORK_TRAIN' | 'RELIEF';
  trainId?: Id;
  startTime: string; // HH:mm local
  durationMinutes: number | null;
  positions: string[];
  status: RecordStatus | Unknown;
}

export interface Position {
  id: Id;
  code: string;
  name: string;
  craft: string;
  requiredQualifications: string[];
  status: RecordStatus;
}

export interface AssignmentType {
  id: Id;
  code: string;
  name: string;
  description: string;
  /** null when the backend did not state it. */
  countsAsDuty: boolean | null;
  status: RecordStatus | Unknown;
}

// ─── Employees ─────────────────────────────────────────────────────
export type EmploymentStatus = Unknown | 'ACTIVE' | 'ON_LEAVE' | 'SUSPENDED' | 'INACTIVE' | 'TERMINATED';
export type Availability = Unknown | 'AVAILABLE' | 'ON_DUTY' | 'RESTING' | 'ON_LEAVE' | 'UNAVAILABLE' | 'BOOKED_OFF';
export type ContactChannel = 'SMS' | 'VOICE' | 'EMAIL' | 'IN_APP';

export interface ContactPreferences {
  primary: ContactChannel;
  channels: ContactChannel[];
  quietHours?: { start: string; end: string } | null;
}

export interface Employee {
  id: Id;
  number: string; // Postman
  name: string; // Postman
  craft: string; // Postman — classification
  seniorityDate: ISODate; // Postman
  seniorityRank: number | null; // Postman
  qualifications: string[]; // Postman
  email?: string;
  phone?: string;
  designation?: string;
  homeTerminalId?: Id;
  homeTerminalName?: string;
  joiningDate?: ISODate;
  status: EmploymentStatus;
  availability: Availability;
  contactPreferences?: ContactPreferences;
  restrictions: string[];
  /** False when the backend sent no restrictions at all, which is not the same as "none". */
  restrictionsProvided?: boolean;
}

export interface EmployeeInput {
  number: string;
  name: string;
  craft: string;
  seniorityDate: ISODate;
  seniorityRank: number | null;
  qualifications: string[];
  email?: string;
  phone?: string;
  designation?: string;
  homeTerminalId?: Id;
  joiningDate?: ISODate;
  status?: EmploymentStatus;
  contactPreferences?: ContactPreferences;
  restrictions?: string[];
}

export interface EmployeeHistoryEntry {
  id: Id;
  effectiveFrom: ISODate;
  effectiveTo?: ISODate | null;
  field: string;
  previous: string;
  next: string;
  changedBy: string;
  reason: string;
}

// ─── Qualifications & seniority ───────────────────────────────────
export type QualificationKind = 'TERRITORY' | 'EQUIPMENT' | 'CERTIFICATION' | 'MEDICAL' | 'RULES';
export type VerificationStatus = 'VERIFIED' | 'PENDING' | 'REJECTED';
export interface QualificationDef {
  code: string;
  name: string;
  kind: QualificationKind;
  validityMonths: number;
  sensitive: boolean;
  description: string;
}
export interface EmployeeQualification {
  id: Id;
  employeeId: Id;
  employeeName: string;
  code: string;
  name: string;
  kind: QualificationKind;
  issuedOn: ISODate;
  expiresOn: ISODate | null;
  /** False when the backend said nothing about expiry, which is not the same as "does not expire". */
  expiryProvided?: boolean;
  verification: VerificationStatus;
  evidence?: { fileName: string; uploadedAt: ISODateTime } | null;
  sensitive: boolean;
}
export interface SeniorityEntry {
  employeeId: Id;
  name: string;
  number: string;
  craft: string;
  terminalId?: Id;
  terminalName?: string;
  district: string;
  seniorityDate: ISODate;
  rank: number;
  tieBreaker?: string;
}
export interface TieBreakerRule {
  order: number;
  field: 'BIRTH_DATE' | 'HIRE_TIMESTAMP' | 'EMPLOYEE_NUMBER' | 'LOTTERY' | 'PRIOR_SERVICE';
  direction: 'ASC' | 'DESC';
}

// ─── Boards ────────────────────────────────────────────────────────
export type BoardType = Unknown | 'REGULAR' | 'SPARE' | 'POOL' | 'EXTRA_LIST' | 'RELIEF' | 'ASSIGNED_JOB';
export type BoardOrdering = Unknown | 'MILEAGE' | 'FIFO' | 'SENIORITY' | 'ROTATION';
export type RestState = Unknown | 'RESTED' | 'ON_DUTY' | 'RESTING' | 'WARNING' | 'HARD_STOP';
export type QualState = Unknown | 'VALID' | 'EXPIRING' | 'EXPIRED';

export interface BoardMember {
  employeeId: Id;
  name: string;
  number: string;
  position: number;
  craft: string;
  terminalName?: string;
  availability: Availability;
  restStatus: RestState;
  qualificationStatus: QualState;
  mileage: number | null;
  overtimeHours: number | null;
  availableAt: ISODateTime | null;
  lastAssignment?: string;
}

export interface Board {
  id: Id;
  name: string; // Postman
  terminalId: Id; // Postman
  ordering: BoardOrdering; // Postman
  terminalName?: string;
  type: BoardType;
  craft?: string;
  members: BoardMember[];
  status: RecordStatus | Unknown;
  updatedAt?: ISODateTime;
}

export interface BoardHistoryEntry {
  at: ISODateTime;
  employeeName: string;
  from: number | null;
  to: number | null;
  reason: string;
  actor: string;
}

// ─── Vacancies & calling ──────────────────────────────────────────
export type VacancyStatus = Unknown | 'OPEN' | 'CALLING' | 'FILLED' | 'UNFILLED' | 'ESCALATED' | 'CANCELLED';
export type Priority = Unknown | 'CRITICAL' | 'HIGH' | 'NORMAL' | 'LOW';

export interface Vacancy {
  id: Id;
  jobId: Id; // Postman
  boardId: Id; // Postman
  startAt: ISODateTime; // Postman
  expectedMinutes: number | null; // Postman
  requiredQualifications: string[]; // Postman
  jobName?: string;
  trainNumber?: string;
  boardName?: string;
  terminalId?: Id;
  terminalName?: string;
  position?: string;
  status: VacancyStatus;
  priority: Priority;
  reason?: string;
  createdAt?: ISODateTime;
  filledBy?: string | null;
  activeCallId?: Id | null;
  escalationLevel?: number;
}

export interface EligibleCandidate {
  employeeId: Id;
  name: string;
  number?: string;
  rank: number;
  /** null when the backend did not state it. */
  eligible: boolean | null;
  recommended: boolean;
  availability: Availability;
  restStatus: RestState;
  qualificationStatus: QualState;
  seniorityRank: number | null;
  boardPosition?: number;
  availableAt?: ISODateTime | null;
  exclusionReasons: string[];
  explanation?: string;
}

export type CallMode = Unknown | 'AUTO' | 'SUPERVISED' | 'MANUAL';
export type CallStatus = Unknown | 'IN_PROGRESS' | 'AWAITING_APPROVAL' | 'ACCEPTED' | 'EXHAUSTED' | 'ESCALATED' | 'CANCELLED';
export type CallOutcome = 'ACCEPTED' | 'REFUSED' | 'NO_ANSWER' | 'UNAVAILABLE' | 'INVALID_NUMBER' | 'ACKNOWLEDGED';
export type DeliveryStatus = Unknown | 'QUEUED' | 'SENT' | 'DELIVERED' | 'FAILED';

export interface CallAttempt {
  id: Id;
  sequence: number;
  employeeId: Id;
  employeeName: string;
  channel: ContactChannel | Unknown;
  startedAt: ISODateTime;
  deliveryStatus: DeliveryStatus;
  outcome?: CallOutcome | null;
  respondedAt?: ISODateTime | null;
  note?: string;
  recordedBy?: string;
}

export interface Call {
  id: Id;
  vacancyId: Id; // Postman
  mode: CallMode; // Postman
  status: CallStatus;
  startedAt: ISODateTime;
  startedBy?: string;
  vacancyLabel?: string;
  attempts: CallAttempt[];
  /** False when the backend sent no attempt list at all, which is not the same as an empty one. */
  attemptsProvided?: boolean;
  assignedEmployeeId?: Id | null;
  escalated?: boolean;
}

export type OverrideStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export interface OverrideRequest {
  id: Id;
  callId: Id;
  employeeId: Id;
  employeeName?: string;
  reasonCode: string;
  note: string;
  status: OverrideStatus;
  requestedBy: string;
  requestedAt: ISODateTime;
  hardStop?: boolean;
}

// ─── Duty & rest ──────────────────────────────────────────────────
export interface DutyWindow {
  /** Monitoring period as configured in the backend, e.g. 24H, 7D, 28D. */
  window: string;
  usedMinutes: number;
  limitMinutes: number;
}
export interface DutyRestStatus {
  employeeId: Id;
  employeeName?: string;
  state: RestState;
  windows: DutyWindow[];
  currentDutyMinutes: number | null;
  completedRestMinutes: number | null;
  requiredRestMinutes: number | null;
  remainingDutyMinutes: number | null;
  timeToLimitMinutes: number | null;
  projectedAvailableAt: ISODateTime | null;
  ruleVersion: string;
  explanation: string;
  /** Backend's own answer to "may this employee work"; null or absent when not stated. */
  eligible?: boolean | null;
  /** Rest still to be taken, and the backend's status text, when it sends those instead of a compliance state. */
  restMinutesRemaining?: number | null;
  reportedStatus?: string;
  evaluatedAt: ISODateTime | null;
  /** Known only when the backend returns it for the employee. */
  homeTerminalId?: Id;
  /** Set when the status of this employee could not be loaded. */
  loadError?: string;
  timeline?: { start: ISODateTime; end: ISODateTime; kind: 'DUTY' | 'REST' }[];
}
export interface DutyProjection {
  start: ISODateTime;
  minutes: number;
  /** null when the backend did not state it. */
  allowed: boolean | null;
  projectedState: RestState;
  projectedEnd: ISODateTime;
  violations: string[];
  ruleVersion: string;
  explanation: string;
}
export interface TimeRecord {
  id?: Id;
  employeeId: Id;
  onDuty: ISODateTime;
  offDuty: ISODateTime;
}

// ─── Rules ────────────────────────────────────────────────────────
export type RuleCategory =
  | Unknown
  | 'SENIORITY' | 'QUALIFICATIONS' | 'AVAILABILITY' | 'MILEAGE' | 'DUTY_HOURS' | 'REST_PERIOD'
  | 'OVERTIME' | 'LEAVE' | 'CALLING_ORDER' | 'VACATION_ALLOCATION' | 'JOB_BIDDING';
export type RuleStatus = Unknown | 'DRAFT' | 'SIMULATED' | 'APPROVED' | 'SCHEDULED' | 'ACTIVE' | 'DISABLED' | 'RETIRED';
export type RuleOutcome = Unknown | 'BLOCK' | 'HARD_STOP' | 'WARNING' | 'REQUIRE_APPROVAL' | 'DEPRIORITIZE' | 'INFO';

export interface RuleCondition {
  field: string;
  operator: Unknown | 'GT' | 'GTE' | 'LT' | 'LTE' | 'EQ' | 'NEQ' | 'IN';
  threshold: number | string;
  unit: 'HOURS' | 'MINUTES' | 'DAYS' | 'MILES' | 'KM' | 'COUNT' | 'RANK' | 'NONE';
}

export interface Rule {
  id: Id;
  type: string; // Postman — e.g. MAX_DUTY
  scope: string; // Postman — GLOBAL | TERMINAL:<id> | CRAFT:<craft>
  condition: Record<string, unknown>; // Postman
  outcome: RuleOutcome; // Postman
  effectiveFrom: ISODate; // Postman
  effectiveTo?: ISODate | null; // Postman
  name: string;
  category: RuleCategory;
  conditions: RuleCondition[];
  priority: number | null;
  status: RuleStatus;
  version: number | null;
  createdBy?: string;
  createdAt?: ISODateTime;
  approvedBy?: string | null;
  approvedAt?: ISODateTime | null;
  description?: string;
}

export interface RuleSimulation {
  ruleId: Id;
  from: ISODate;
  to: ISODate;
  evaluatedAssignments: number | null;
  affectedEmployees: number | null;
  violationsBefore: number | null;
  violationsAfter: number | null;
  hardStopsAfter: number | null;
  byDay: { date: ISODate; before: number; after: number }[];
  samples: { employeeName: string; assignment: string; before: string; after: string }[];
  matchedEvents: number | null;
  notes: string[];
}

// ─── Leave & vacation ─────────────────────────────────────────────
export type LeaveType = Unknown | 'PERSONAL' | 'SICK' | 'VACATION' | 'BOOK_OFF' | 'REST' | 'BEREAVEMENT' | 'TRAINING';
export type RequestStatus = Unknown | 'PENDING' | 'APPROVED' | 'DENIED' | 'CANCELLED';
export interface LeaveRequest {
  id: Id;
  employeeId: Id;
  employeeName?: string;
  type: LeaveType; // Postman
  from: ISODateTime; // Postman
  to: ISODateTime; // Postman
  status: RequestStatus;
  note?: string;
  submittedAt?: ISODateTime;
  decidedBy?: string | null;
  decisionNote?: string | null;
}
export interface LeaveBalance {
  type: LeaveType;
  entitledHours: number;
  usedHours: number;
  pendingHours: number;
  remainingHours: number;
}
export interface VacationAllocation {
  employeeId: Id;
  employeeName: string;
  seniorityRank: number | null;
  weeks: { start: ISODate; end: ISODate; choice: number | null }[];
  preferenceHonouredPct: number | null;
  note?: string;
}
export interface VacationRun {
  id: Id;
  craft: string; // Postman
  terminalId: Id; // Postman
  year: number | null; // Postman
  status: Unknown | 'PREVIEW' | 'PUBLISHED' | 'REVERSED';
  createdAt?: ISODateTime;
  allocations: VacationAllocation[];
  conflicts: string[];
}

// ─── Bidding ──────────────────────────────────────────────────────
export type BidCycleStatus = Unknown | 'DRAFT' | 'OPEN' | 'CLOSED' | 'AWARDS_PREVIEWED' | 'PUBLISHED';
export interface BidCycle {
  id: Id;
  jobIds: Id[]; // Postman
  opens: ISODateTime; // Postman
  closes: ISODateTime; // Postman
  name?: string;
  status: BidCycleStatus;
  bidsSubmitted?: number;
  eligibleCount?: number;
}
export interface BidAward {
  jobId: Id;
  jobName: string;
  employeeId: Id | null;
  employeeName: string | null;
  seniorityRank: number | null;
  preferenceRank: number | null;
  explanation: string;
}

// ─── Self service ─────────────────────────────────────────────────
export interface ScheduleItem {
  acknowledgedAt?: ISODateTime;
  id: Id;
  title: string;
  kind: 'ASSIGNMENT' | 'DEADHEAD' | 'RELIEF' | 'TRAINING' | 'LEAVE' | 'REST';
  start: ISODateTime;
  end: ISODateTime;
  terminalName?: string;
  trainNumber?: string;
  position?: string;
  status?: 'CONFIRMED' | 'TENTATIVE' | 'CANCELLED';
}
export interface Notice {
  id: Id;
  title: string;
  body: string;
  publishedAt: ISODateTime;
  requiresAck: boolean;
  acknowledgedAt?: ISODateTime | null;
  severity: 'INFO' | 'IMPORTANT' | 'CRITICAL';
}

// ─── Audit ────────────────────────────────────────────────────────
export interface AuditEvent {
  id: Id;
  at: ISODateTime;
  actor: string;
  eventType: string;
  entityType?: string;
  entityId?: string;
  employee?: string | null;
  ruleVersion?: string | null;
  previousValue?: unknown;
  newValue?: unknown;
  reason?: string | null;
  approver?: string | null;
  explanation?: string | null;
  details?: unknown;
}

// ─── Reports ──────────────────────────────────────────────────────
export interface DashboardReport {
  totalEmployees: number | null;
  availableCrew: number | null;
  onDutyCrew: number | null;
  restingCrew: number | null;
  onLeave: number | null;
  openVacancies: number | null;
  filledVacancies: number | null;
  totalTrains: number | null;
  totalTerminals: number | null;
  totalYards: number | null;
  complianceAlerts: number | null;
  expiringQualifications: number | null;
  activeCalls: number | null;
  pendingLeaveRequests: number | null;
  availabilityTrend: { date: string; available: number; onDuty: number; resting: number; leave: number }[];
  workforceByCraft: { craft: string; count: number }[];
  vacancyTrend: { date: string; opened: number; filled: number; unfilled: number }[];
  callingPerformance: { date: string; accepted: number; refused: number; noAnswer: number; avgResponseMin: number }[];
  coverage: { terminal: string; required: number; covered: number }[];
  compliance: { date: string; compliant: number; warning: number; hardStop: number }[];
  generatedAt: ISODateTime | null;
}

// ─── Notifications / ops feed ─────────────────────────────────────
export interface AppNotification {
  id: Id;
  title: string;
  body: string;
  at: ISODateTime;
  kind: 'CALL' | 'VACANCY' | 'COMPLIANCE' | 'APPROVAL' | 'SYSTEM' | 'NOTICE';
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  read: boolean;
  href?: string;
}

export interface ActivityItem {
  id: Id;
  at: ISODateTime;
  actor: string;
  action: string;
  target: string;
  kind: 'CALL' | 'VACANCY' | 'ASSIGNMENT' | 'RULE' | 'LEAVE' | 'EMPLOYEE' | 'SYSTEM';
}

export interface Assignment {
  id: Id;
  employeeId: Id | null;
  employeeName: string | null;
  jobId?: Id;
  jobName: string;
  trainId?: Id;
  trainNumber?: string;
  boardId?: Id;
  terminalId?: Id;
  terminalName?: string;
  position: string;
  kind: Unknown | 'REGULAR' | 'TEMPORARY' | 'RELIEF' | 'DEADHEAD' | 'EXTRA';
  /** One of the organization's own assignment types (master data). */
  assignmentTypeId?: Id | null;
  start: ISODateTime;
  end: ISODateTime;
  status: Unknown | 'PLANNED' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  recurrence?: string | null;
  warnings: string[];
}

export interface ScheduleTemplate {
  id: Id;
  name: string;
  terminalId: Id;
  recurrence: string;
  slots: { jobName: string; position: string; start: string; durationMinutes: number }[];
  active: boolean;
}

export interface ScheduleValidation {
  /** null when the backend gave no verdict. Only true allows the assignment to be created. */
  valid: boolean | null;
  conflicts: string[];
  warnings: string[];
  ruleVersion?: string;
}

// ─── Attendance ───────────────────────────────────────────────────
export interface AttendanceRecord {
  id: Id;
  employeeId: Id;
  employeeName: string;
  date: ISODate;
  orderedAt: ISODateTime | null;
  onDutyAt: ISODateTime | null;
  offDutyAt: ISODateTime | null;
  workedMinutes: number;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'LEAVE' | 'BOOKED_OFF';
  source: 'SYSTEM' | 'MANUAL' | 'CORRECTION';
  approval: RequestStatus;
}
export interface MileageRecord {
  id: Id;
  employeeId: Id;
  employeeName: string;
  date: ISODate;
  trainNumber: string;
  miles: number;
  approval: RequestStatus;
}
export interface OvertimeRecord {
  id: Id;
  employeeId: Id;
  employeeName: string;
  date: ISODate;
  hours: number;
  reason: string;
  approval: RequestStatus;
}
export interface EqualizationRow {
  employeeId: Id;
  employeeName: string;
  boardName: string;
  overtimeHours: number;
  mileage: number;
  deviationPct: number;
}
export interface TimeCorrection {
  id: Id;
  employeeId: Id;
  employeeName: string;
  recordDate: ISODate;
  field: 'ON_DUTY' | 'OFF_DUTY' | 'ORDER_TIME';
  previous: ISODateTime;
  requested: ISODateTime;
  reason: string;
  status: RequestStatus;
}
export interface PayrollExportBatch {
  id: Id;
  from: ISODate;
  to: ISODate;
  records: number;
  status: 'PREVIEW' | 'QUEUED' | 'SENT' | 'ACKNOWLEDGED' | 'FAILED';
  createdAt: ISODateTime;
  createdBy: string;
}
export interface PayrollEvent {
  /** Position in the response, added here; events have no ID of their own. */
  row?: number;
  employeeNumber: string;
  employeeName: string;
  date: ISODate;
  code: string;
  /** null when the backend did not return it. */
  hours: number | null;
  miles?: number | null;
}

// ─── Approvals ────────────────────────────────────────────────────
export type ApprovalKind = 'LEAVE' | 'TIME_RECORD' | 'RULE' | 'ASSIGNMENT_OVERRIDE' | 'VACATION' | 'BID' | 'CALL_OVERRIDE';
export interface ApprovalItem {
  id: Id;
  kind: ApprovalKind;
  title: string;
  requestedBy: string;
  employee?: string | null;
  submittedAt: ISODateTime;
  reasonCode: string;
  explanation: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  ruleVersion?: string | null;
  level: number;
  levelsRequired: number;
  status: RequestStatus | 'ESCALATED';
  escalation?: string | null;
  hardStop?: boolean;
  history: { at: ISODateTime; actor: string; action: string; note?: string }[];
  sourceId?: Id;
}

// ─── Administration ───────────────────────────────────────────────
export interface AppUser {
  id: Id;
  name: string;
  email: string;
  roles: RoleKey[];
  terminals: string[];
  status: 'ACTIVE' | 'DISABLED' | 'INVITED';
  lastSignIn?: ISODateTime | null;
  source: 'ENTRA_ID' | 'LOCAL';
}
export interface RoleDef {
  key: RoleKey;
  name: string;
  description: string;
  userCount: number;
  permissions: string[];
}
export interface NotificationTemplate {
  id: Id;
  name: string;
  channel: ContactChannel;
  event: string;
  subject?: string;
  body: string;
  fields: string[];
  updatedAt: ISODateTime;
  active: boolean;
}
export interface NotificationLog {
  id: Id;
  at: ISODateTime;
  channel: ContactChannel;
  recipient: string;
  template: string;
  status: DeliveryStatus;
  error?: string | null;
  attempts: number;
}
export interface OrgSettings {
  organizationName: string;
  operatingTimezone: string;
  defaultTerminalId: string;
  callResponseWindowMinutes: number;
  escalationContacts: string[];
  sessionTimeoutMinutes: number;
  maskSensitiveData: boolean;
  supportEmail: string;
}
export interface RetentionPolicy {
  id: Id;
  dataset: string;
  retentionYears: number;
  basis: string;
  action: 'DELETE' | 'ANONYMIZE' | 'ARCHIVE';
}
export interface LegalHold {
  id: Id;
  name: string;
  scope: string;
  placedBy: string;
  placedAt: ISODateTime;
  status: 'ACTIVE' | 'RELEASED';
}
export interface PrivacyRequest {
  id: Id;
  kind: 'ACCESS' | 'CORRECTION' | 'EXPORT' | 'DELETION';
  employeeName: string;
  submittedAt: ISODateTime;
  dueAt: ISODateTime;
  status: 'RECEIVED' | 'IN_REVIEW' | 'COMPLETED' | 'REJECTED';
  detail: string;
}

// ─── Integrations ─────────────────────────────────────────────────
export type IntegrationKey = 'ENTRA_ID' | 'HR' | 'TIME_ATTENDANCE' | 'PAYROLL' | 'ERP' | 'NOTIFICATION_GATEWAY';
export interface Integration {
  key: IntegrationKey;
  name: string;
  description: string;
  status: 'CONNECTED' | 'DEGRADED' | 'DISCONNECTED' | 'NOT_CONFIGURED';
  lastSyncAt: ISODateTime | null;
  nextSyncAt: ISODateTime | null;
  processed24h: number;
  rejected24h: number;
  errors24h: number;
  healthScore: number;
  syncSchedule?: { enabled: boolean; frequency: string; time: string | null };
  config: Record<string, string | number | boolean>;
}
export interface FieldMapping {
  source: string;
  target: string;
  transform: 'NONE' | 'UPPERCASE' | 'DATE_ISO' | 'TRIM' | 'LOOKUP';
  required: boolean;
}
export interface SyncRun {
  id: Id;
  integration: IntegrationKey;
  startedAt: ISODateTime;
  finishedAt: ISODateTime | null;
  processed: number;
  rejected: number;
  status: 'SUCCESS' | 'PARTIAL' | 'FAILED' | 'RUNNING';
}
export interface FailedMessage {
  id: Id;
  integration: IntegrationKey;
  at: ISODateTime;
  reference: string;
  error: string;
  attempts: number;
  status: 'FAILED' | 'RETRY_QUEUED' | 'RESOLVED';
}

// ─── Reports ──────────────────────────────────────────────────────
export interface SavedReport {
  id: Id;
  name: string;
  dataset: string;
  columns: string[];
  groupBy?: string | null;
  aggregation?: 'COUNT' | 'SUM' | 'AVG' | 'MIN' | 'MAX' | null;
  measure?: string | null;
  chart: 'TABLE' | 'BAR' | 'LINE' | 'PIE';
  filters: { field: string; op: string; value: string }[];
  schedule?: { frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY'; recipients: string[]; format: 'CSV' | 'XLSX' | 'PDF' } | null;
  createdBy: string;
  updatedAt: ISODateTime;
}
