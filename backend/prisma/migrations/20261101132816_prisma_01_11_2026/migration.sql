-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN', 'MANAGER', 'SUPER_ADMIN');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'SUSPENDED', 'BLOCKED');

-- CreateEnum
CREATE TYPE "OwnerVerificationStatus" AS ENUM ('CREATED', 'PENDING', 'SUBMITTED', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE');

-- CreateEnum
CREATE TYPE "TurfStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "PaymentProvider" AS ENUM ('STRIPE', 'MANUAL');

-- CreateEnum
CREATE TYPE "PaymentEventStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED');

-- CreateEnum
CREATE TYPE "ManagerPermission" AS ENUM ('TURF_VIEW', 'TURF_CREATE', 'TURF_UPDATE', 'TURF_DELETE', 'SLOT_VIEW', 'SLOT_MANAGE', 'BOOKING_VIEW', 'BOOKING_MANAGE', 'FACILITY_VIEW', 'FACILITY_MANAGE', 'PACKAGE_VIEW', 'PACKAGE_MANAGE', 'REVIEW_VIEW', 'REVIEW_MANAGE');

-- CreateEnum
CREATE TYPE "RefundStatus" AS ENUM ('REQUESTED', 'APPROVED', 'REJECTED', 'PROCESSED');

-- CreateEnum
CREATE TYPE "PayoutStatus" AS ENUM ('PENDING', 'PROCESSING', 'PAID', 'FAILED');

-- CreateEnum
CREATE TYPE "InvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "CommissionType" AS ENUM ('PERCENTAGE', 'FLAT_PER_BOOKING', 'FIXED');

-- CreateEnum
CREATE TYPE "FixedPeriod" AS ENUM ('MONTHLY', 'QUARTERLY', 'HALF_YEARLY', 'YEARLY');

-- CreateEnum
CREATE TYPE "SlotSatus" AS ENUM ('AVAILABLE', 'WAITLIST', 'BOOKED', 'EXPIRED', 'PLAYED', 'ABANDONED', 'ABSENT');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('PREBOOKED', 'CONFIRMED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('BKASH', 'ROKET', 'NAGAD', 'CASH', 'OTHERS');

-- CreateEnum
CREATE TYPE "PaymentType" AS ENUM ('ADVANCE', 'REMAINING', 'FULL');

-- CreateEnum
CREATE TYPE "InvoiceStatus" AS ENUM ('DRAFT', 'PAID', 'PARTIALLY_PAID', 'UNPAID');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PROCESSING', 'SUCCEEDED', 'FAILED', 'CANCELLED', 'REFUNDED', 'PARTIALLY_REFUNDED', 'UNPAID', 'PARTIALLY_PAID', 'PAID');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('FREE_TRIAL', 'ACTIVE', 'EXPIRING', 'EXPIRED', 'CANCELLED', 'INACTIVE');

-- CreateEnum
CREATE TYPE "InvoiceFor" AS ENUM ('O', 'U');

-- CreateEnum
CREATE TYPE "SubscriptionAction" AS ENUM ('TRIAL_STARTED', 'SUBSCRIBED', 'RENEWED', 'UPGRADED', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "FeatureType" AS ENUM ('GENERAL', 'PREMIUM');

-- CreateTable
CREATE TABLE "booking" (
    "id" TEXT NOT NULL,
    "bookingNumber" TEXT NOT NULL,
    "mobile" TEXT,
    "status" "BookingStatus" NOT NULL DEFAULT 'PREBOOKED',
    "baseAmount" DECIMAL(12,2) NOT NULL,
    "packageAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "discountAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "totalAmount" DECIMAL(12,2) NOT NULL,
    "bookingExpiresAt" TIMESTAMP(3),
    "idempotencyKey" TEXT NOT NULL,
    "numberOfSlot" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,
    "bookedById" TEXT,

    CONSTRAINT "booking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "booking_slot" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "booking_slot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TurfCategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TurfCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Facility" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Facility_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "package_facilitie" (
    "packageId" TEXT NOT NULL,
    "facilityId" TEXT NOT NULL,

    CONSTRAINT "package_facilitie_pkey" PRIMARY KEY ("packageId","facilityId")
);

-- CreateTable
CREATE TABLE "turf_facilitie" (
    "turfId" TEXT NOT NULL,
    "facilityId" TEXT NOT NULL,

    CONSTRAINT "turf_facilitie_pkey" PRIMARY KEY ("turfId","facilityId")
);

-- CreateTable
CREATE TABLE "invoice" (
    "id" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "invoiceDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "invoiceFor" "InvoiceFor" NOT NULL,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "discount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(12,2) NOT NULL,
    "paidAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "isFullPaid" BOOLEAN NOT NULL DEFAULT false,
    "status" "InvoiceStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,
    "bookingId" TEXT,
    "subscriptionLogId" TEXT,

    CONSTRAINT "invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment" (
    "id" TEXT NOT NULL,
    "paymentNumber" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "type" "PaymentType" NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'UNPAID',
    "providerTransactionId" TEXT,
    "paymentIntentId" TEXT,
    "checkoutSessionId" TEXT,
    "payerMobileNumber" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "rawEventId" TEXT,
    "receivedById" TEXT,
    "reference" TEXT,
    "note" TEXT,
    "paidAt" TIMESTAMP(3),
    "failureCode" TEXT,
    "failureMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "numbering_counter" (
    "key" TEXT NOT NULL,
    "currentValue" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "numbering_counter_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "refund" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "reason" TEXT,
    "status" "RefundStatus" NOT NULL DEFAULT 'REQUESTED',
    "requestedBy" TEXT NOT NULL,
    "processedBy" TEXT,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "refund_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "manager_profile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contactNumber" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "manager_profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "turf_manager" (
    "id" TEXT NOT NULL,
    "turfId" TEXT NOT NULL,
    "managerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "turf_manager_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "manager_permission_grant" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "permission" "ManagerPermission" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "manager_permission_grant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "owner_profile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "companyName" TEXT,
    "bussinessEmail" TEXT,
    "contactNumber" TEXT,
    "address" TEXT,
    "nidNumber" TEXT,
    "tradeLicenseNumber" TEXT,
    "etin" TEXT,
    "bin" TEXT,
    "businessLogo" TEXT,
    "nidImage" TEXT,
    "tradeLicenseDocument" TEXT,
    "etinDocument" TEXT,
    "binDocument" TEXT,
    "verificationStatus" "OwnerVerificationStatus" NOT NULL DEFAULT 'CREATED',
    "verifiedById" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "owner_profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "owner_gallery_item" (
    "id" TEXT NOT NULL,
    "ownerProfileId" TEXT NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "imageUrl" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "owner_gallery_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "owner_blog" (
    "id" TEXT NOT NULL,
    "ownerProfileId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "coverImage" TEXT,
    "readMinutes" INTEGER,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "owner_blog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "announcement" (
    "id" TEXT NOT NULL,
    "ownerProfileId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'INFO',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "announcement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "owner_social_link" (
    "id" TEXT NOT NULL,
    "ownerProfileId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "icon" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "owner_social_link_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "owner_hero_section" (
    "id" TEXT NOT NULL,
    "ownerProfileId" TEXT NOT NULL,
    "headline" TEXT NOT NULL,
    "subheadline" TEXT,
    "coverImage" TEXT,
    "overlayOpacity" INTEGER NOT NULL DEFAULT 40,
    "textAlign" TEXT NOT NULL DEFAULT 'CENTER',
    "isVisible" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "owner_hero_section_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "owner_about_section" (
    "id" TEXT NOT NULL,
    "ownerProfileId" TEXT NOT NULL,
    "heading" TEXT NOT NULL DEFAULT 'About Us',
    "body" TEXT NOT NULL,
    "highlights" JSONB,
    "imageUrl" TEXT,
    "isVisible" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "owner_about_section_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "owner_contact_section" (
    "id" TEXT NOT NULL,
    "ownerProfileId" TEXT NOT NULL,
    "heading" TEXT NOT NULL DEFAULT 'Contact Us',
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "openingHours" TEXT,
    "isVisible" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "owner_contact_section_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "owner_faq_item" (
    "id" TEXT NOT NULL,
    "ownerProfileId" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "owner_faq_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "turfId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "isHidden" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_reply" (
    "id" TEXT NOT NULL,
    "reviewId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "comment" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "review_reply_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feature" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" "FeatureType" NOT NULL DEFAULT 'GENERAL',
    "key" TEXT,
    "planId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "feature_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_plan" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tierLevel" INTEGER NOT NULL,
    "maxTurfs" INTEGER NOT NULL,
    "isFreeTrialAllowed" BOOLEAN NOT NULL DEFAULT false,
    "freeTrialDuration" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "subscription_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_price" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "period" "FixedPeriod" NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "subscription_price_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'FREE_TRIAL',
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "freeStart" DATE,
    "freeEnd" DATE,
    "isFreeUsed" BOOLEAN NOT NULL DEFAULT false,
    "isFreeActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_log" (
    "id" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "action" "SubscriptionAction" NOT NULL,
    "status" "SubscriptionStatus" NOT NULL,
    "period" "FixedPeriod" NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "subscription_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "turf" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "address" TEXT NOT NULL,
    "allowAdvancePayment" BOOLEAN NOT NULL DEFAULT false,
    "advancePaymentAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "latitude" DECIMAL(13,10) NOT NULL,
    "longitude" DECIMAL(13,10) NOT NULL,
    "status" "TurfStatus" NOT NULL DEFAULT 'ACTIVE',
    "defaultSlotDuration" INTEGER NOT NULL DEFAULT 90,
    "defaultSlotPrice" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Dhaka',
    "establishedSince" DATE NOT NULL,
    "openingTime" INTEGER NOT NULL,
    "closingTime" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "turf_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "slot_time_setup" (
    "id" TEXT NOT NULL,
    "timeName" TEXT NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,
    "isPeakTime" BOOLEAN NOT NULL DEFAULT false,
    "slotDuration" INTEGER NOT NULL DEFAULT 90,
    "ownerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "slot_time_setup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_phone_number" (
    "id" TEXT NOT NULL,
    "turfId" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_phone_number_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "turf_price_rule" (
    "id" TEXT NOT NULL,
    "turfId" TEXT NOT NULL,
    "slotTimeSetupId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "price" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "turf_price_rule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "turf_slot" (
    "id" TEXT NOT NULL,
    "turfId" TEXT NOT NULL,
    "slotDate" DATE NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,
    "price" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "slotStatus" "SlotSatus" NOT NULL DEFAULT 'AVAILABLE',
    "isPeakTime" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "turf_slot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "turf_image" (
    "id" TEXT NOT NULL,
    "turfId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "altText" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "turf_image_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "package" (
    "id" TEXT NOT NULL,
    "turfId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "price" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "package_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT,
    "name" TEXT NOT NULL,
    "image" TEXT,
    "phoneNumber" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "needPasswordChange" BOOLEAN NOT NULL DEFAULT false,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "issuer" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "booking_bookingNumber_key" ON "booking"("bookingNumber");

-- CreateIndex
CREATE UNIQUE INDEX "booking_idempotencyKey_key" ON "booking"("idempotencyKey");

-- CreateIndex
CREATE INDEX "booking_userId_createdAt_idx" ON "booking"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "booking_bookedById_idx" ON "booking"("bookedById");

-- CreateIndex
CREATE INDEX "booking_status_createdAt_idx" ON "booking"("status", "createdAt");

-- CreateIndex
CREATE INDEX "booking_bookingExpiresAt_idx" ON "booking"("bookingExpiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "booking_slot_slotId_key" ON "booking_slot"("slotId");

-- CreateIndex
CREATE INDEX "booking_slot_bookingId_idx" ON "booking_slot"("bookingId");

-- CreateIndex
CREATE INDEX "booking_slot_slotId_idx" ON "booking_slot"("slotId");

-- CreateIndex
CREATE UNIQUE INDEX "TurfCategory_name_key" ON "TurfCategory"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Facility_name_key" ON "Facility"("name");

-- CreateIndex
CREATE UNIQUE INDEX "invoice_invoiceNumber_key" ON "invoice"("invoiceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "invoice_bookingId_key" ON "invoice"("bookingId");

-- CreateIndex
CREATE UNIQUE INDEX "invoice_subscriptionLogId_key" ON "invoice"("subscriptionLogId");

-- CreateIndex
CREATE UNIQUE INDEX "payment_paymentNumber_key" ON "payment"("paymentNumber");

-- CreateIndex
CREATE UNIQUE INDEX "payment_providerTransactionId_key" ON "payment"("providerTransactionId");

-- CreateIndex
CREATE UNIQUE INDEX "payment_paymentIntentId_key" ON "payment"("paymentIntentId");

-- CreateIndex
CREATE UNIQUE INDEX "payment_checkoutSessionId_key" ON "payment"("checkoutSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "payment_idempotencyKey_key" ON "payment"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "payment_rawEventId_key" ON "payment"("rawEventId");

-- CreateIndex
CREATE INDEX "payment_invoiceId_paidAt_idx" ON "payment"("invoiceId", "paidAt");

-- CreateIndex
CREATE INDEX "refund_paymentId_status_idx" ON "refund"("paymentId", "status");

-- CreateIndex
CREATE INDEX "refund_bookingId_status_idx" ON "refund"("bookingId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "manager_profile_userId_key" ON "manager_profile"("userId");

-- CreateIndex
CREATE INDEX "turf_manager_turfId_idx" ON "turf_manager"("turfId");

-- CreateIndex
CREATE INDEX "turf_manager_managerId_idx" ON "turf_manager"("managerId");

-- CreateIndex
CREATE UNIQUE INDEX "turf_manager_turfId_managerId_key" ON "turf_manager"("turfId", "managerId");

-- CreateIndex
CREATE INDEX "manager_permission_grant_permission_idx" ON "manager_permission_grant"("permission");

-- CreateIndex
CREATE UNIQUE INDEX "manager_permission_grant_assignmentId_permission_key" ON "manager_permission_grant"("assignmentId", "permission");

-- CreateIndex
CREATE UNIQUE INDEX "owner_profile_userId_key" ON "owner_profile"("userId");

-- CreateIndex
CREATE INDEX "owner_profile_verificationStatus_idx" ON "owner_profile"("verificationStatus");

-- CreateIndex
CREATE INDEX "owner_profile_verifiedById_idx" ON "owner_profile"("verifiedById");

-- CreateIndex
CREATE INDEX "owner_gallery_item_ownerProfileId_active_sortOrder_idx" ON "owner_gallery_item"("ownerProfileId", "active", "sortOrder");

-- CreateIndex
CREATE INDEX "owner_blog_ownerProfileId_published_publishedAt_idx" ON "owner_blog"("ownerProfileId", "published", "publishedAt");

-- CreateIndex
CREATE UNIQUE INDEX "owner_blog_ownerProfileId_slug_key" ON "owner_blog"("ownerProfileId", "slug");

-- CreateIndex
CREATE INDEX "announcement_ownerProfileId_isActive_idx" ON "announcement"("ownerProfileId", "isActive");

-- CreateIndex
CREATE INDEX "owner_social_link_ownerProfileId_isActive_sortOrder_idx" ON "owner_social_link"("ownerProfileId", "isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "owner_hero_section_ownerProfileId_key" ON "owner_hero_section"("ownerProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "owner_about_section_ownerProfileId_key" ON "owner_about_section"("ownerProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "owner_contact_section_ownerProfileId_key" ON "owner_contact_section"("ownerProfileId");

-- CreateIndex
CREATE INDEX "owner_faq_item_ownerProfileId_isActive_sortOrder_idx" ON "owner_faq_item"("ownerProfileId", "isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "review_bookingId_key" ON "review"("bookingId");

-- CreateIndex
CREATE INDEX "review_turfId_rating_idx" ON "review"("turfId", "rating");

-- CreateIndex
CREATE INDEX "review_userId_idx" ON "review"("userId");

-- CreateIndex
CREATE INDEX "review_reply_reviewId_idx" ON "review_reply"("reviewId");

-- CreateIndex
CREATE UNIQUE INDEX "feature_key_key" ON "feature"("key");

-- CreateIndex
CREATE INDEX "feature_planId_idx" ON "feature"("planId");

-- CreateIndex
CREATE INDEX "feature_type_idx" ON "feature"("type");

-- CreateIndex
CREATE INDEX "feature_key_idx" ON "feature"("key");

-- CreateIndex
CREATE UNIQUE INDEX "feature_name_planId_key" ON "feature"("name", "planId");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_plan_name_key" ON "subscription_plan"("name");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_plan_tierLevel_key" ON "subscription_plan"("tierLevel");

-- CreateIndex
CREATE INDEX "subscription_price_planId_idx" ON "subscription_price"("planId");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_price_planId_period_key" ON "subscription_price"("planId", "period");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_userId_key" ON "subscription"("userId");

-- CreateIndex
CREATE INDEX "subscription_status_idx" ON "subscription"("status");

-- CreateIndex
CREATE INDEX "subscription_userId_idx" ON "subscription"("userId");

-- CreateIndex
CREATE INDEX "subscription_endDate_idx" ON "subscription"("endDate");

-- CreateIndex
CREATE INDEX "subscription_log_subscriptionId_idx" ON "subscription_log"("subscriptionId");

-- CreateIndex
CREATE INDEX "subscription_log_endDate_idx" ON "subscription_log"("endDate");

-- CreateIndex
CREATE INDEX "turf_ownerId_status_idx" ON "turf"("ownerId", "status");

-- CreateIndex
CREATE INDEX "turf_categoryId_status_idx" ON "turf"("categoryId", "status");

-- CreateIndex
CREATE INDEX "slot_time_setup_startMinute_endMinute_timeName_ownerId_idx" ON "slot_time_setup"("startMinute", "endMinute", "timeName", "ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "slot_time_setup_startMinute_endMinute_timeName_ownerId_key" ON "slot_time_setup"("startMinute", "endMinute", "timeName", "ownerId");

-- CreateIndex
CREATE INDEX "payment_phone_number_turfId_idx" ON "payment_phone_number"("turfId");

-- CreateIndex
CREATE UNIQUE INDEX "payment_phone_number_turfId_method_key" ON "payment_phone_number"("turfId", "method");

-- CreateIndex
CREATE INDEX "turf_price_rule_turfId_dayOfWeek_slotTimeSetupId_idx" ON "turf_price_rule"("turfId", "dayOfWeek", "slotTimeSetupId");

-- CreateIndex
CREATE UNIQUE INDEX "turf_price_rule_turfId_dayOfWeek_slotTimeSetupId_key" ON "turf_price_rule"("turfId", "dayOfWeek", "slotTimeSetupId");

-- CreateIndex
CREATE INDEX "turf_slot_turfId_slotDate_active_idx" ON "turf_slot"("turfId", "slotDate", "active");

-- CreateIndex
CREATE INDEX "turf_slot_turfId_slotDate_slotStatus_idx" ON "turf_slot"("turfId", "slotDate", "slotStatus");

-- CreateIndex
CREATE UNIQUE INDEX "turf_slot_turfId_slotDate_startMinute_endMinute_key" ON "turf_slot"("turfId", "slotDate", "startMinute", "endMinute");

-- CreateIndex
CREATE INDEX "turf_image_turfId_sortOrder_idx" ON "turf_image"("turfId", "sortOrder");

-- CreateIndex
CREATE INDEX "package_turfId_active_idx" ON "package"("turfId", "active");

-- CreateIndex
CREATE UNIQUE INDEX "package_turfId_name_key" ON "package"("turfId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_phoneNumber_key" ON "users"("phoneNumber");

-- CreateIndex
CREATE INDEX "users_role_idx" ON "users"("role");

-- CreateIndex
CREATE INDEX "users_status_idx" ON "users"("status");

-- CreateIndex
CREATE INDEX "users_isDeleted_idx" ON "users"("isDeleted");

-- CreateIndex
CREATE UNIQUE INDEX "session_token_key" ON "session"("token");

-- CreateIndex
CREATE INDEX "session_userId_idx" ON "session"("userId");

-- CreateIndex
CREATE INDEX "account_userId_idx" ON "account"("userId");

-- CreateIndex
CREATE INDEX "verification_identifier_idx" ON "verification"("identifier");

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_bookedById_fkey" FOREIGN KEY ("bookedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_slot" ADD CONSTRAINT "booking_slot_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_slot" ADD CONSTRAINT "booking_slot_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "turf_slot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package_facilitie" ADD CONSTRAINT "package_facilitie_facilityId_fkey" FOREIGN KEY ("facilityId") REFERENCES "Facility"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package_facilitie" ADD CONSTRAINT "package_facilitie_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "package"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turf_facilitie" ADD CONSTRAINT "turf_facilitie_facilityId_fkey" FOREIGN KEY ("facilityId") REFERENCES "Facility"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turf_facilitie" ADD CONSTRAINT "turf_facilitie_turfId_fkey" FOREIGN KEY ("turfId") REFERENCES "turf"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_subscriptionLogId_fkey" FOREIGN KEY ("subscriptionLogId") REFERENCES "subscription_log"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_receivedById_fkey" FOREIGN KEY ("receivedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund" ADD CONSTRAINT "refund_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund" ADD CONSTRAINT "refund_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manager_profile" ADD CONSTRAINT "manager_profile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turf_manager" ADD CONSTRAINT "turf_manager_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turf_manager" ADD CONSTRAINT "turf_manager_turfId_fkey" FOREIGN KEY ("turfId") REFERENCES "turf"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manager_permission_grant" ADD CONSTRAINT "manager_permission_grant_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "turf_manager"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "owner_profile" ADD CONSTRAINT "owner_profile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "owner_gallery_item" ADD CONSTRAINT "owner_gallery_item_ownerProfileId_fkey" FOREIGN KEY ("ownerProfileId") REFERENCES "owner_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "owner_blog" ADD CONSTRAINT "owner_blog_ownerProfileId_fkey" FOREIGN KEY ("ownerProfileId") REFERENCES "owner_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement" ADD CONSTRAINT "announcement_ownerProfileId_fkey" FOREIGN KEY ("ownerProfileId") REFERENCES "owner_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "owner_social_link" ADD CONSTRAINT "owner_social_link_ownerProfileId_fkey" FOREIGN KEY ("ownerProfileId") REFERENCES "owner_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "owner_hero_section" ADD CONSTRAINT "owner_hero_section_ownerProfileId_fkey" FOREIGN KEY ("ownerProfileId") REFERENCES "owner_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "owner_about_section" ADD CONSTRAINT "owner_about_section_ownerProfileId_fkey" FOREIGN KEY ("ownerProfileId") REFERENCES "owner_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "owner_contact_section" ADD CONSTRAINT "owner_contact_section_ownerProfileId_fkey" FOREIGN KEY ("ownerProfileId") REFERENCES "owner_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "owner_faq_item" ADD CONSTRAINT "owner_faq_item_ownerProfileId_fkey" FOREIGN KEY ("ownerProfileId") REFERENCES "owner_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_turfId_fkey" FOREIGN KEY ("turfId") REFERENCES "turf"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_reply" ADD CONSTRAINT "review_reply_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "review"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_reply" ADD CONSTRAINT "review_reply_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feature" ADD CONSTRAINT "feature_planId_fkey" FOREIGN KEY ("planId") REFERENCES "subscription_plan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_price" ADD CONSTRAINT "subscription_price_planId_fkey" FOREIGN KEY ("planId") REFERENCES "subscription_plan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_planId_fkey" FOREIGN KEY ("planId") REFERENCES "subscription_plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_log" ADD CONSTRAINT "subscription_log_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "subscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turf" ADD CONSTRAINT "turf_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "TurfCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turf" ADD CONSTRAINT "turf_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slot_time_setup" ADD CONSTRAINT "slot_time_setup_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_phone_number" ADD CONSTRAINT "payment_phone_number_turfId_fkey" FOREIGN KEY ("turfId") REFERENCES "turf"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turf_price_rule" ADD CONSTRAINT "turf_price_rule_slotTimeSetupId_fkey" FOREIGN KEY ("slotTimeSetupId") REFERENCES "slot_time_setup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turf_price_rule" ADD CONSTRAINT "turf_price_rule_turfId_fkey" FOREIGN KEY ("turfId") REFERENCES "turf"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turf_slot" ADD CONSTRAINT "turf_slot_turfId_fkey" FOREIGN KEY ("turfId") REFERENCES "turf"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turf_image" ADD CONSTRAINT "turf_image_turfId_fkey" FOREIGN KEY ("turfId") REFERENCES "turf"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package" ADD CONSTRAINT "package_turfId_fkey" FOREIGN KEY ("turfId") REFERENCES "turf"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
