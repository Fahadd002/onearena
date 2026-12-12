import { z } from "zod";
import { BD_PHONE_RE } from "@/lib/validators";

// --- Login ---
export const loginZodSchema = z.object({
  email: z.string().min(1, "Email or phone is required"),
  password: z.string().min(1, "Password is required"),
});
export type ILoginPayload = z.infer<typeof loginZodSchema>;

export const registerBaseSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters long"),
  email: z.string().email("Invalid email address"),
  password: z.string()
    .min(6, "Password must be at least 6 characters long")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one number")
    .regex(/[@$!%*?&]/, "Password must contain at least one special character (@, $, !, %, *, ?, &)"),
  confirmPassword: z.string(),
  role: z.enum(["owner", "user"]),
});

export const registerZodSchema = registerBaseSchema.refine(
  (data) => data.password === data.confirmPassword,
  { message: "Passwords don't match", path: ["confirmPassword"] }
);

export type IRegisterPayload = z.infer<typeof registerZodSchema>;

export const emailSetupZodSchema = z.object({
  email: z.string().email("Invalid email address"),
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: registerBaseSchema.shape.password,
  confirmPassword: z.string(),
}).refine(
  (data) => data.newPassword === data.confirmPassword,
  { message: "Passwords don't match", path: ["confirmPassword"] }
);
export type IEmailSetupPayload = z.infer<typeof emailSetupZodSchema>;

export const verifyEmailZodSchema = z.object({
  email: z.string().email("Invalid email address"),
  otp: z.string().min(6, "OTP must be 6 digits").max(6, "OTP must be 6 digits"),
});
export type IVerifyEmailPayload = z.infer<typeof verifyEmailZodSchema>;

export const forgotPasswordZodSchema = z.object({
  email: z.string().email("Invalid email address"),
});
export type IForgotPasswordPayload = z.infer<typeof forgotPasswordZodSchema>;


export const resetPasswordZodSchema = z.object({
   email: z.string().email("Invalid email address"),
  otp: z.string().min(6, "OTP must be 6 digits").max(6, "OTP must be 6 digits"),
  newPassword: z.string()
    .min(6, "Password must be at least 6 characters long")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one number")
    .regex(/[@$!%*?&]/, "Password must contain at least one special character (@, $, !, %, *, ?, &)"),
  confirmPassword: z.string(),
});

export type IResetPasswordPayload = z.infer<typeof resetPasswordZodSchema>;

export const turfZodSchema = z.object({
  name: z.string().trim().min(2, "Turf name must be at least 2 characters"),
  categoryId: z.string().min(1, "Please choose a sport"),
  playingFormat: z.string().trim().min(1, "Please choose a playing format"),
  description: z.string(),
  address: z.string().trim().min(5, "Address must be at least 5 characters"),
  timezone: z.string().min(1, "Please choose a timezone"),
  establishedSinceYear: z.string()
    .regex(/^\d{4}$/, "Choose a valid year")
    .refine((year) => Number(year) >= 1990 && Number(year) <= new Date().getFullYear(), "Choose a year from 1990 to the current year"),
  establishedSinceMonth: z.string().regex(/^(0[1-9]|1[0-2])$/, "Choose a valid month"),
  openingTime: z.string().min(1, "Opening time is required").regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a valid opening time"),
  closingTime: z.string().min(1, "Closing time is required").regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a valid closing time"),
  defaultSlotPrice: z.string().refine((value) => Number(value) > 0, "Starting price must be greater than 0"),
  defaultSlotDuration: z.string().refine((value) => Number(value) >= 30, "Slot duration must be at least 30 minutes"),
  latitude: z.string().trim().min(1, "Latitude is required").refine((value) => Number.isFinite(Number(value)) && Number(value) >= -90 && Number(value) <= 90, "Enter a valid latitude"),
  longitude: z.string().trim().min(1, "Longitude is required").refine((value) => Number.isFinite(Number(value)) && Number(value) >= -180 && Number(value) <= 180, "Enter a valid longitude"),
  divisionId: z.string().min(1, "Please choose a division"),
  districtId: z.string().min(1, "Please choose a district"),
  thanaId: z.string().min(1, "Please choose a thana"),
  areaId: z.string().min(1, "Please choose an area"),
});

export const turfPaymentZodSchema = z.object({
  enabled: z.boolean(),
  amount: z.string(),
  defaultSlotPrice: z.string(),
  paymentRows: z.array(z.object({ method: z.string(), number: z.string() })),
}).superRefine((value, ctx) => {
  if (!value.enabled) return;

  const amount = Number(value.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    ctx.addIssue({ code: "custom", path: ["amount"], message: "Enter an advance payment amount greater than 0" });
  } else if (amount > Number(value.defaultSlotPrice)) {
    ctx.addIssue({ code: "custom", path: ["amount"], message: "Advance payment amount cannot be greater than default slot price" });
  }
  if (!value.paymentRows.length) {
    ctx.addIssue({ code: "custom", path: ["paymentRows"], message: "Select at least one payment method" });
  }
  for (const [index, row] of value.paymentRows.entries()) {
    if (!BD_PHONE_RE.test(row.number.trim())) {
      ctx.addIssue({ code: "custom", path: ["paymentRows", index, "number"], message: `Enter a valid phone number for ${row.method}` });
    }
  }
});
