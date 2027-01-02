import type { ComponentType } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { EndpointId } from '@/lib/api/endpoints';
import type { Permission } from '@/lib/auth/permissions';

/** A register is a set of records served by four endpoints: `<key>.list`, `.create`, `.update` and `.transition`. */
export type RegisterKey = { [I in EndpointId]: I extends `${infer K}.transition` ? K : never }[EndpointId];

export interface RegisterRecord {
  id: string;
  status?: string;
  /** Sent by the backend; absent when it keeps none. */
  history?: { at: string; actor: string; action: string; note?: string | null }[];
  [field: string]: unknown;
}

export interface Option { value: string; label: string }

export interface RegisterField {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'date' | 'datetime' | 'time' | 'select' | 'multi' | 'switch';
  required?: boolean;
  /** Required only while another field has one of these values. */
  requiredWhen?: { key: string; in: string[] };
  min?: number;
  max?: number;
  options?: Option[];
  /** List endpoint that supplies the options. Without it the user types the ID. */
  source?: EndpointId;
  /** Narrows the source in the browser; the list APIs take no filters. */
  sourceFilter?: (r: Record<string, unknown>) => boolean;
  optionLabel?: (r: Record<string, unknown>) => string;
  optionValue?: string;
  /** What the ID identifies, for the typed-ID fallback, e.g. "train". */
  noun?: string;
  hint?: string;
  full?: boolean;
  /** This value may not be earlier than the named field's. */
  after?: string;
  email?: boolean;
  /** Offer a filter above the table. */
  filter?: boolean;
  /** Leave out of the table; the detail panel still shows it. */
  hideInTable?: boolean;
  /** A date after which the record is no longer valid. */
  expiry?: boolean;
  /** Set when created, then fixed. */
  immutable?: boolean;
  /** Set by the backend: shown, never asked for or sent. */
  readOnly?: boolean;
}

export interface Transition {
  to: string;
  label: string;
  /** Ask for an explanation, which is sent for the audit record. */
  reason?: boolean;
  destructive?: boolean;
  permission?: Permission | Permission[];
}

export interface RegisterConfig {
  key: RegisterKey;
  label: string;
  singular: string;
  description: string;
  icon?: LucideIcon;
  titleField: string;
  fields: RegisterField[];
  defaults?: Record<string, unknown>;
  write: Permission | Permission[];
  /** Who may add a record, when that differs from who may change one. */
  create?: Permission | Permission[];
  /** Next steps by current status. The backend decides whether each is allowed. */
  transitions?: Record<string, Transition[]>;
  /** In these states the record can no longer be edited. */
  locked?: string[];
  kpis?: { label: string; tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'cyan'; count: (rows: RegisterRecord[]) => number }[];
  /** Extra content in the detail panel. */
  Extra?: ComponentType<{ record: RegisterRecord }>;
  note?: string;
  /** Other cached data that a change here affects. */
  invalidates?: string[][];
}

/** Keeps literal types checked while letting configs live in plain arrays. */
export const defineRegister = (c: RegisterConfig): RegisterConfig => c;
export const opts = (...values: string[]): Option[] => values.map((v) => ({ value: v, label: v.charAt(0) + v.slice(1).toLowerCase().replace(/_/g, ' ') }));
