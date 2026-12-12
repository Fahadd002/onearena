import { z } from 'zod';

const idSchema = z.union([z.string().trim().min(1), z.number().int(), z.bigint()]);

export const createSubGroupSchema = z.object({
  accountsSubGroupId: idSchema.optional(),
  accountsGroupId: idSchema,
  name: z.string().trim().min(1, 'Name is required').max(100),
  turfId: z.string().trim().min(1, 'turfId is required').optional(),
  code: z.string().trim().max(3).optional(),
});

export const updateSubGroupSchema = z
  .object({
    accountsGroupId: idSchema.optional(),
    name: z.string().trim().min(1, 'Name is required').max(100).optional(),
    code: z.string().trim().min(1, 'Code is required').max(3).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field is required to update',
  });

export const createControlSchema = z.object({
  accountsControlId: idSchema.optional(),
  accountsSubGroupId: idSchema,
  name: z.string().trim().min(1, 'Name is required').max(100),
  turfId: z.string().trim().min(1, 'turfId is required').optional(),
  code: z.string().trim().max(3).optional(),
});

export const updateControlSchema = z
  .object({
    accountsSubGroupId: idSchema.optional(),
    name: z.string().trim().min(1, 'Name is required').max(100).optional(),
    code: z.string().trim().min(1, 'Code is required').max(3).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field is required to update',
  });

export const createSubsidiarySchema = z.object({
  accountsSubsidiaryId: idSchema.optional(),
  accountsControlId: idSchema,
  name: z.string().trim().min(1, 'Name is required').max(100),
  turfId: z.string().trim().min(1, 'turfId is required').optional(),
  code: z.string().trim().max(3).optional(),
});

export const updateSubsidiarySchema = z
  .object({
    accountsControlId: idSchema.optional(),
    name: z.string().trim().min(1, 'Name is required').max(100).optional(),
    code: z.string().trim().min(1, 'Code is required').max(3).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field is required to update',
  });

export const createAccountSchema = z.object({
  accountsId: idSchema.optional(),
  accountsSubsidiaryId: idSchema,
  name: z.string().trim().min(1, 'Name is required').max(200),
  openingBalance: z.union([z.number(), z.string().trim().min(1)]).optional(),
  turfId: z.string().trim().min(1, 'turfId is required').optional(),
  categorizationId: z.number().int().nullable().optional(),
});

export const updateAccountSchema = z
  .object({
    accountsSubsidiaryId: idSchema.optional(),
    name: z.string().trim().min(1, 'Name is required').max(200).optional(),
    openingDate: z.union([z.string().trim().min(1), z.date()]).optional(),
    openingBalance: z.union([z.number(), z.string().trim().min(1)]).optional(),
    balanceType: z.string().trim().min(1, 'Balance type is required').max(2).optional(),
    categorizationId: z.number().int().nullable().optional(),
    code: z.string().trim().min(1, 'Code is required').max(4).optional(),
    fullCode: z.string().trim().min(1, 'Full code is required').max(14).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field is required to update',
  });
