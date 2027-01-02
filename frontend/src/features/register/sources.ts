import type { RegisterField } from './types';

const s = (v: unknown) => (v == null ? '' : String(v));
type F = Partial<RegisterField> & { key: string; label: string };

/** Fields that refer to records kept elsewhere in CrewRail. */
export const employeeField = (f: F): RegisterField => ({ type: 'select', source: 'employees.list', noun: 'employee', optionLabel: (r) => [s(r.name), r.number ? `#${s(r.number)}` : ''].filter(Boolean).join(' · '), ...f });
export const terminalField = (f: F): RegisterField => ({ type: 'select', source: 'terminals.list', noun: 'terminal', ...f });
export const trainField = (f: F): RegisterField => ({ type: 'select', source: 'trains.list', noun: 'train', optionLabel: (r) => [s(r.number), s(r.symbol)].filter(Boolean).join(' · '), ...f });
export const jobField = (f: F): RegisterField => ({ type: 'select', source: 'jobs.list', noun: 'job', ...f });
export const qualificationsField = (f: F): RegisterField => ({ type: 'multi', source: 'qualifications.catalogue', noun: 'qualification codes', optionValue: 'code', optionLabel: (r) => s(r.code), ...f });
