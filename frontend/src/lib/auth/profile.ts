import type { RoleKey } from '@/types/domain';
import { ROLE_ORDER } from './permissions';

export interface BackendProfile {
  userId: string;
  username: string;
  name: string;
  roles: RoleKey[];
  /** Role values the backend sent that CrewRail does not recognise. */
  unknownRoles: string[];
  /** Permission keys exactly as sent; permissions.ts translates them. Undefined when the backend sent no list. */
  permissions?: string[];
  terminals: string[];
  employeeId?: string;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (...vs: unknown[]) => {
  const v = vs.find((x) => (typeof x === 'string' && x.trim() !== '') || typeof x === 'number');
  return v === undefined ? '' : String(v);
};
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** Role entries may be plain strings or objects such as { name: 'ADMIN' }. */
function roleNames(v: unknown): string[] {
  const list = Array.isArray(v) ? v : v == null ? [] : [v];
  return list.map((r) => (isObj(r) ? str(r.name, r.role, r.key, r.code, r.authority) : str(r))).filter(Boolean);
}

/** The backend's name for the administrator role, verified against GET /v1/auth/roles. */
const ROLE_ALIASES: Record<string, RoleKey> = { SYSTEM_ADMIN: 'ADMIN' };

const permissionList = (v: unknown) => (Array.isArray(v) ? strings(v) : undefined);
/** Reads GET /v1/auth/permissions: an object with a permissions list, or the list itself. */
export const parsePermissions = (raw: unknown) => permissionList(isObj(raw) ? raw.permissions : raw);

/**
 * Reads GET /v1/auth/me. The collection has no response example, so container and field names are
 * tolerated; role values are not. Only the six exact role names (ADMIN is SYSTEM_ADMIN
 * in the backend) are accepted, and nothing is
 * inferred when they are missing.
 */
export function parseProfile(raw: unknown): BackendProfile {
  const root = isObj(raw) ? raw : {};
  const nested = [root.user, root.profile, root.data].find(isObj) ?? {};
  const get = (...keys: string[]) => keys.flatMap((k) => [root[k], nested[k]]);
  const named = [...roleNames(root.roles ?? nested.roles), ...roleNames(root.role ?? nested.role)].map((r) => (Object.hasOwn(ROLE_ALIASES, r) ? ROLE_ALIASES[r] : r));
  const username = str(...get('username', 'email', 'preferredUsername', 'sub'));
  const known = new Set<string>(ROLE_ORDER);
  return {
    userId: str(...get('id', 'userId', 'actorId', 'sub')) || username,
    username,
    name: str(...get('name', 'displayName', 'fullName')) || username,
    roles: ROLE_ORDER.filter((r) => named.includes(r)),
    unknownRoles: [...new Set(named.filter((r) => !known.has(r)))],
    permissions: permissionList(root.permissions ?? nested.permissions),
    terminals: strings(root.terminals ?? nested.terminals),
    employeeId: str(...get('employeeId')) || undefined,
  };
}
