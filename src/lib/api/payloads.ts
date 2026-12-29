/**
 * Request bodies, exactly as defined in docs/crewrail.postman_collection.json.
 * Nothing outside the contract is sent; payloads.test.ts compares these with the collection.
 */
import type { Board, CallMode, Employee, Rule, Terminal, Vacancy } from '@/types/domain';

type EmployeeFields = Pick<Employee, 'number' | 'name' | 'craft' | 'seniorityDate' | 'qualifications'> & { seniorityRank: number };

export const employeePayload = ({ number, name, craft, seniorityDate, seniorityRank, qualifications }: EmployeeFields) => ({ number, name, craft, seniorityDate, seniorityRank, qualifications });
export const seniorityPayload = ({ seniorityDate, seniorityRank }: { seniorityDate: string; seniorityRank: number }) => ({ seniorityDate, seniorityRank });
export const qualificationsPayload = (qualifications: string[]) => ({ qualifications });
export const terminalPayload = ({ code, name }: Partial<Pick<Terminal, 'code' | 'name'>>) => ({ code, name });
export const boardPayload = ({ name, terminalId, ordering }: Pick<Board, 'name' | 'terminalId' | 'ordering'>) => ({ name, terminalId, ordering });
export const vacancyPayload = ({ jobId, boardId, startAt, expectedMinutes, requiredQualifications }: Pick<Vacancy, 'jobId' | 'boardId' | 'startAt' | 'expectedMinutes' | 'requiredQualifications'>) => ({ jobId, boardId, startAt, expectedMinutes, requiredQualifications });
export const callPayload = ({ vacancyId, mode }: { vacancyId: string; mode: CallMode }) => ({ vacancyId, mode });
export const outcomePayload = ({ outcome, note }: { outcome: string; note: string }) => ({ outcome, note });
export const overridePayload = ({ employeeId, reasonCode, note }: { employeeId: string; reasonCode: string; note: string }) => ({ employeeId, reasonCode, note });
export const timeRecordPayload = ({ employeeId, onDuty, offDuty }: { employeeId: string; onDuty: string; offDuty: string }) => ({ employeeId, onDuty, offDuty });
export const rulePayload = ({ type, scope, condition, outcome, effectiveFrom, effectiveTo }: Pick<Rule, 'type' | 'scope' | 'condition' | 'outcome' | 'effectiveFrom' | 'effectiveTo'>) => ({ type, scope, condition, outcome, effectiveFrom, effectiveTo });
export const simulationPayload = ({ from, to }: { from: string; to: string }) => ({ from, to });
export const leaveDecisionPayload = ({ approved, note }: { approved: boolean; note: string }) => ({ approved, note });
export const bidCyclePayload = ({ jobIds, opens, closes }: { jobIds: string[]; opens: string; closes: string }) => ({ jobIds, opens, closes });
export const vacationRunPayload = ({ craft, terminalId, year }: { craft: string; terminalId: string; year: number }) => ({ craft, terminalId, year });
export const leaveRequestPayload = ({ type, from, to }: { type: string; from: string; to: string }) => ({ type, from, to });
export const bidPayload = (rankedJobIds: string[]) => ({ rankedJobIds });
export const importPayload = (rows: { externalId: string; name: string; status: string }[]) => rows.map(({ externalId, name, status }) => ({ externalId, name, status }));
