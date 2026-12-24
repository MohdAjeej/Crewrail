import { z } from 'zod';

const phone = z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/, 'Enter a valid phone number').optional().or(z.literal(''));

export const employeeSchema = z
  .object({
    number: z.string().trim().min(1, 'Employee ID is required').max(20),
    name: z.string().trim().min(2, 'Full name is required').max(120),
    email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
    phone,
    designation: z.string().trim().max(80).optional().or(z.literal('')),
    craft: z.string().min(1, 'Classification is required'),
    homeTerminalId: z.string().min(1, 'Home terminal is required'),
    joiningDate: z.string().min(1, 'Joining date is required'),
    seniorityDate: z.string().min(1, 'Seniority date is required'),
    seniorityRank: z.coerce.number().int('Whole number').min(1, 'Rank must be 1 or higher'),
    status: z.enum(['ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'INACTIVE', 'TERMINATED']),
    qualifications: z.array(z.string()),
    primaryChannel: z.enum(['SMS', 'VOICE', 'EMAIL', 'IN_APP']),
    channels: z.array(z.enum(['SMS', 'VOICE', 'EMAIL', 'IN_APP'])).min(1, 'Select at least one contact channel'),
    restrictions: z.string().optional(),
    effectiveFrom: z.string().optional(),
    reason: z.string().optional(),
  })
  .refine((v) => v.channels.includes(v.primaryChannel), { message: 'Primary channel must be one of the enabled channels', path: ['primaryChannel'] });

export type EmployeeFormValues = z.infer<typeof employeeSchema>;

/** Validation for an edit (reason + effective date required for audited changes). */
export const employeeEditSchema = employeeSchema.superRefine((v, ctx) => {
  if (!v.effectiveFrom) ctx.addIssue({ code: 'custom', path: ['effectiveFrom'], message: 'Effective date is required' });
  if (!v.reason || v.reason.trim().length < 5) ctx.addIssue({ code: 'custom', path: ['reason'], message: 'Give a reason (min 5 characters)' });
});

/** CSV import row (HR feed format). */
export const importRowSchema = z.object({
  number: z.string().trim().min(1, 'number missing'),
  name: z.string().trim().min(2, 'name missing'),
  craft: z.string().trim().min(1, 'craft missing'),
  seniorityDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'seniorityDate must be YYYY-MM-DD'),
  seniorityRank: z.coerce.number().int().min(1, 'seniorityRank must be ≥ 1'),
  status: z.string().optional(),
  email: z.string().email('invalid email').optional().or(z.literal('')),
  homeTerminalId: z.string().optional(),
});
export type ImportRow = z.infer<typeof importRowSchema>;
