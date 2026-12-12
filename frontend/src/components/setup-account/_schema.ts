import { z } from "zod";

export const createHierarchyItemSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  code: z.string().trim().optional(),
});

export type CreateHierarchyItemValues = z.infer<typeof createHierarchyItemSchema>;

export const createAccountSchema = z.object({
  turfId: z.string().trim().optional(),
  accountsGroupId: z.string().trim().min(1, "Group is required"),
  accountsSubGroupId: z.string().trim().min(1, "Sub-Group is required"),
  accountsControlId: z.string().trim().min(1, "Control is required"),
  accountsSubsidiaryId: z.string().trim().min(1, "Subsidiary is required"),
  name: z.string().trim().min(1, "Name is required"),
  categorization: z.string().trim().min(1, "Categorization is required"),
});

export type CreateAccountFormValues = z.infer<typeof createAccountSchema>;
