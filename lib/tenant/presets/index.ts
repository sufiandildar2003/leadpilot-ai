import type { Tenant } from "../types";
import { aurora } from "./aurora";
import { brightsmile, keystone, pixelforge, saffron } from "./others";

export const PRESETS: Tenant[] = [aurora, brightsmile, keystone, saffron, pixelforge];
export const DEFAULT_TENANT = aurora;

export function getPreset(id: string): Tenant | undefined {
  return PRESETS.find((t) => t.id === id);
}
