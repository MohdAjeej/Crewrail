/**
 * Request bodies, exactly as defined in docs/crewrail.postman_collection.json.
 * Nothing outside the contract is sent; contract.test.ts compares these with the collection.
 */
import type { AssignmentType, Board, CallMode, ContactPreferences, Employee, Job, Rule, Terminal, Train, Vacancy, Yard } from '@/types/domain';

type EmployeeFields = Pick<Employee, 'number' | 'name' | 'craft' | 'seniorityDate' | 'qualifications'> & { seniorityRank: number };

export const employeePayload = ({ number, name, craft, seniorityDate, seniorityRank, qualifications }: EmployeeFields) => ({ number, name, craft, seniorityDate, seniorityRank, qualifications });
/**
 * The contract sends channels as text, e.g. "SMS,EMAIL". It has no field for the primary channel, so the
 * primary is written first. That order is an assumption until the backend confirms it.
 */
export const contactPreferencesText = ({ primary, channels }: Pick<ContactPreferences, 'primary' | 'channels'>) => [...new Set([...(channels.includes(primary) ? [primary] : []), ...channels])].join(',');
/** The contract writes "no restrictions" as the word NONE. */
export const restrictionsText = (restrictions: string[]) => restrictions.join('; ') || 'NONE';
export const employeeProfilePayload = ({ name, craft, status, homeTerminalId, restrictions, contactPreferences }: { name: string; craft: string; status: string; homeTerminalId?: string; restrictions: string; contactPreferences: string }) => ({ name, craft, status, homeTerminalId, restrictions, contactPreferences });
export const contactPayload = (contactPreferences: string) => ({ contactPreferences });
export const seniorityPayload = ({ seniorityDate, seniorityRank }: { seniorityDate: string; seniorityRank: number }) => ({ seniorityDate, seniorityRank });
export const qualificationsPayload = (qualifications: string[]) => ({ qualifications });
export const terminalPayload = ({ code, name }: Partial<Pick<Terminal, 'code' | 'name'>>) => ({ code, name });
export const yardPayload = ({ code, name, terminalId }: Partial<Yard>) => ({ code, name, terminalId });
export const trainPayload = ({ number, symbol, name, originTerminalId, destinationTerminalId, status }: Partial<Train>) => ({ number, symbol, name, originTerminalId, destinationTerminalId, status });
export const jobPayload = ({ code, name, craft, terminalId, requiredQualifications }: Partial<Job>) => ({ code, name, craft, terminalId, requiredQualifications });
export const assignmentTypePayload = ({ code, name, countsAsDuty }: Partial<AssignmentType>) => ({ code, name, countsAsDuty });
export interface AssignmentBody { employeeId?: string; jobId: string; /** Left out for work without a train or board; the backend's validation decides whether that is allowed. */ trainId?: string; boardId?: string; kind: string; startAt: string; endAt: string }
/** Used for both validation and creation, so what is created is exactly what was validated. */
export const assignmentPayload = ({ employeeId, jobId, trainId, boardId, kind, startAt, endAt }: AssignmentBody): AssignmentBody => ({ employeeId, jobId, trainId, boardId, kind, startAt, endAt });
export const boardPayload = ({ name, terminalId, ordering }: Pick<Board, 'name' | 'terminalId' | 'ordering'>) => ({ name, terminalId, ordering });
export const vacancyPayload = ({ jobId, boardId, startAt, expectedMinutes, requiredQualifications }: Pick<Vacancy, 'jobId' | 'boardId' | 'startAt' | 'expectedMinutes' | 'requiredQualifications'>) => ({ jobId, boardId, startAt, expectedMinutes, requiredQualifications });
export const callPayload = ({ vacancyId, mode }: { vacancyId: string; mode: CallMode }) => ({ vacancyId, mode });
export const outcomePayload = ({ outcome, note }: { outcome: string; note: string }) => ({ outcome, note });
export const overridePayload = ({ employeeId, reasonCode, note }: { employeeId: string; reasonCode: string; note: string }) => ({ employeeId, reasonCode, note });
export const timeRecordPayload = ({ employeeId, onDuty, offDuty }: { employeeId: string; onDuty: string; offDuty: string }) => ({ employeeId, onDuty, offDuty });
export const rulePayload = ({ type, scope, condition, outcome, effectiveFrom, effectiveTo }: Pick<Rule, 'type' | 'scope' | 'condition' | 'outcome' | 'effectiveFrom' | 'effectiveTo'>) => ({ type, scope, condition, outcome, effectiveFrom, effectiveTo });
export const ruleSchedulePayload = (effectiveFrom: string) => ({ effectiveFrom });
export const simulationPayload = ({ from, to }: { from: string; to: string }) => ({ from, to });
export const leaveDecisionPayload = ({ approved, note }: { approved: boolean; note: string }) => ({ approved, note });
export const bidCyclePayload = ({ jobIds, opens, closes }: { jobIds: string[]; opens: string; closes: string }) => ({ jobIds, opens, closes });
export const vacationRunPayload = ({ craft, terminalId, year }: { craft: string; terminalId: string; year: number }) => ({ craft, terminalId, year });
export const leaveRequestPayload = ({ type, from, to }: { type: string; from: string; to: string }) => ({ type, from, to });
export const bidPayload = (rankedJobIds: string[]) => ({ rankedJobIds });
export const importPayload = (rows: { externalId: string; name: string; status: string }[]) => rows.map(({ externalId, name, status }) => ({ externalId, name, status }));
