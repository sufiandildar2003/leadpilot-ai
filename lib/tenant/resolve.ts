import { z } from "zod";
import { buildCustomTenant } from "./custom";
import { DEFAULT_TENANT, getPreset } from "./presets";
import { customTenantSchema } from "./schema";
import type { Tenant } from "./types";

/** How the browser tells the API which business it is talking to. */
export const tenantRefSchema = z
  .union([
    z.object({ type: z.literal("preset"), id: z.string().max(60) }),
    customTenantSchema.extend({ type: z.literal("custom") }),
  ])
  .optional();

export type TenantRef = z.infer<typeof tenantRefSchema>;

export function resolveTenant(ref: TenantRef): Tenant {
  if (!ref) return DEFAULT_TENANT;
  if (ref.type === "preset") return getPreset(ref.id) ?? DEFAULT_TENANT;
  const { type: _type, ...input } = ref;
  return buildCustomTenant(input);
}
