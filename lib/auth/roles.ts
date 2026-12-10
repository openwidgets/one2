/** Organization roles are server-verified membership values, never client claims. */
export const ORGANIZATION_ROLES = ["owner", "admin", "manager", "member"] as const;
export type OrganizationRole = (typeof ORGANIZATION_ROLES)[number];
export type OrganizationPermission = "read" | "manage" | "admin" | "owner";
const allowed: Record<OrganizationPermission, readonly OrganizationRole[]> = {
  read: ORGANIZATION_ROLES,
  manage: ["owner", "admin", "manager"],
  admin: ["owner", "admin"],
  owner: ["owner"],
};
export function hasOrganizationPermission(role: string | null | undefined, permission: OrganizationPermission): boolean {
  return typeof role === "string" && allowed[permission].includes(role as OrganizationRole);
}