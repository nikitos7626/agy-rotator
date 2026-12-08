import { z } from "zod";

export const quotaBucketSchema = z
  .object({
    percentage: z.number().min(0).max(100),
    resetTime: z.string().nullable(),
  })
  .strict();

export type QuotaBucket = z.infer<typeof quotaBucketSchema>;

export const accountQuotaSchema = z
  .object({
    gemini: quotaBucketSchema.nullable(),
    claude: quotaBucketSchema.nullable(),
  })
  .strict();

export type AccountQuota = z.infer<typeof accountQuotaSchema>;

export const accountSchema = z
  .object({
    id: z.string().min(1),
    email: z.string().email(),
    name: z.string(),
    disabled: z.boolean(),
    lastUsed: z.number().nullable(),
    quota: accountQuotaSchema.nullable(),
  })
  .strict();

export type Account = z.infer<typeof accountSchema>;

export const accountsStateSchema = z
  .object({
    accounts: z.array(accountSchema),
    currentAgyId: z.string().nullable(),
    currentIdeId: z.string().nullable(),
    currentClassicId: z.string().nullable(),
    accountsFilePath: z.string(),
  })
  .strict();

export type AccountsState = z.infer<typeof accountsStateSchema>;

export const switchInputSchema = z
  .object({
    email: z.string().email(),
  })
  .strict();

export const targetStatusSchema = z
  .object({
    target: z.enum(["acp", "agy", "ide", "classic"]),
    ok: z.boolean(),
    message: z.string(),
  })
  .strict();

export const switchResultSchema = z
  .object({
    ok: z.boolean(),
    email: z.string().email(),
    targets: z.array(targetStatusSchema),
    reloaded: z.boolean(),
    reloadMessage: z.string(),
    state: accountsStateSchema,
  })
  .strict();

export type SwitchResult = z.infer<typeof switchResultSchema>;

export const reloadResultSchema = z
  .object({
    ok: z.boolean(),
    message: z.string(),
  })
  .strict();

export type ReloadResult = z.infer<typeof reloadResultSchema>;
