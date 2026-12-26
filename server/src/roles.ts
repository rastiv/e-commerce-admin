// The four roles. Permissions are derived from the role on the server,
// never stored per user or accepted from the client.
// TODO(stage 2): move the roles and the role to permission mapping from
// client/src/lib/roles.ts to shared code that the client and the API import.
export const ROLES = ['administrator', 'manager', 'employee', 'guest'] as const

export type Role = (typeof ROLES)[number]
