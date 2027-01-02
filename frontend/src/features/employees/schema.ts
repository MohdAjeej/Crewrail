import { z } from 'zod';

const phone = z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/, 'Enter a valid phone number').optional().or(z.literal(''));

const base = z.object({
  number: z.string().trim().max(20),
  name: z.string().trim().max(120),
  email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
  phone,
  designation: z.string().trim().max(80).optional().or(z.literal('')),
  craft: z.string(),
  homeTerminalId: z.string().optional(),
  joiningDate: z.string().optional(),
  seniorityDate: z.string(),
  seniorityRank: z.preprocess((v) => (v === '' || v == null ? null : v), z.coerce.number({ invalid_type_error: 'Whole number' }).int('Whole number').min(1, 'Rank must be 1 or higher').nullable()),
  status: z.enum(['ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'INACTIVE', 'TERMINATED', 'UNKNOWN']),
  qualifications: z.array(z.string()),
  primaryChannel: z.enum(['SMS', 'VOICE', 'EMAIL', 'IN_APP']),
  channels: z.array(z.enum(['SMS', 'VOICE', 'EMAIL', 'IN_APP'])),
  restrictions: z.string().optional(),
  /** False while editing an employee whose current restrictions the backend did not send. */
  restrictionsProvided: z.boolean().optional(),
});
type Values = z.output<typeof base>;

const need = (v: Values, ctx: z.RefinementCtx, keys: Partial<Record<keyof Values, string>>) => {
  for (const [k, message] of Object.entries(keys)) if (!v[k as keyof Values]) ctx.addIssue({ code: 'custom', path: [k], message });
};
const contractRules = (v: Values, ctx: z.RefinementCtx) => {
  need(v, ctx, { number: 'Employee ID is required', craft: 'Classification is required', seniorityDate: 'Seniority date is required', seniorityRank: 'Seniority rank is required' });
  if (v.name.length < 2) ctx.addIssue({ code: 'custom', path: ['name'], message: 'Full name is required' });
};

/** Create: the fields of POST /api/employees. */
export const employeeSchema = base.superRefine(contractRules);
export type EmployeeFormValues = Values;

/**
 * Edit: PUT /api/employees/:id replaces the whole profile, so nothing the backend left out may be overwritten by a default.
 * Seniority is a separate call and may stay empty when the backend did not send it.
 */
export const employeeEditSchema = base.extend({ email: z.string().optional(), phone: z.string().optional() }).superRefine((v, ctx) => {
  need(v, ctx, { craft: 'Classification is required', homeTerminalId: 'Home terminal is required' });
  if (v.name.length < 2) ctx.addIssue({ code: 'custom', path: ['name'], message: 'Full name is required' });
  if (v.seniorityDate || v.seniorityRank) need(v, ctx, { seniorityDate: 'Seniority date is required', seniorityRank: 'Seniority rank is required' });
  if (v.status === 'UNKNOWN') ctx.addIssue({ code: 'custom', path: ['status'], message: 'Choose the employment status' });
  if (v.restrictionsProvided === false && !v.restrictions?.trim()) ctx.addIssue({ code: 'custom', path: ['restrictions'], message: 'The backend did not send the current restrictions. Enter them, or NONE.' });
  if (!v.channels.length) ctx.addIssue({ code: 'custom', path: ['channels'], message: 'Select at least one contact channel' });
  else if (!v.channels.includes(v.primaryChannel)) ctx.addIssue({ code: 'custom', path: ['primaryChannel'], message: 'Primary channel must be one of the enabled channels' });
});

/** CSV import row: exactly the fields of the bulk employee import. "number" is accepted as a column name for externalId. */
export const importRowSchema = z.preprocess(
  (r) => (r && typeof r === 'object' && !('externalId' in r) && 'number' in r ? { ...r, externalId: r.number } : r),
  z.object({
    externalId: z.string({ required_error: 'externalId missing' }).trim().min(1, 'externalId missing'),
    name: z.string({ required_error: 'name missing' }).trim().min(2, 'name missing'),
    status: z.string({ required_error: 'status missing' }).trim().min(1, 'status missing'),
  }),
);
export type ImportRow = z.output<typeof importRowSchema>;
