const configuredApiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
const fileUrl = process.env.NEXT_PUBLIC_GET_FILE_URL;

if (!configuredApiBaseUrl) {
    throw new Error("NEXT_PUBLIC_API_BASE_URL is not defined");
}

export const API_BASE_URL = configuredApiBaseUrl.replace(/\/$/, "");
export const GET_FILE_URL = (fileUrl || "").replace(/\/$/, "");

export const SERVER_API_BASE_URL = (process.env.INTERNAL_API_BASE_URL || API_BASE_URL).replace(/\/$/, "");

export function getApiBaseUrlForHost(host: string): string {
    if (API_BASE_URL.startsWith("/")) return API_BASE_URL;
    const apiUrl = new URL(API_BASE_URL);
    if (
        apiUrl.protocol === "https:" &&
        !apiUrl.port &&
        apiUrl.hostname.startsWith("www.") &&
        host.toLowerCase() === apiUrl.hostname.slice(4)
    ) {
        return `https://${host.toLowerCase()}${apiUrl.pathname.replace(/\/$/, "")}`;
    }
    return API_BASE_URL;
}

export function getBrowserApiBaseUrl(): string {
    return typeof window === "undefined"
        ? API_BASE_URL
        : getApiBaseUrlForHost(window.location.host);
}

export const API_ENDPOINTS = {
    offers: {
        list: "/offers",
        byId: "/offers/:id",
        status: "/offers/:id/status",
        public: "/offers/public",
        publicByCode: "/offers/public/offer/:code",
        publicById: "/offers/public/:id",
        validate: "/offers/validate",
        validateBooking: "/offers/validate-booking",
        available: "/offers/available",
        hasActiveCoupon: "/offers/has-active-coupon",
        imageUpload: "/offers/upload-image",
        owner: "/owner/offers",
        userOffers: "/users/me/offers",
        userRewards: "/users/me/rewards",
        userProgress: "/users/me/offer-progress",
    },
    // ─────────────────────────── Marketplace & Catalog ───────────────────────────
    marketplace: {
        // Turfs & catalog
        turfs: "/turfs",
        turfSlotsCalendar: "/turfs/slots-calendar",
        categories: "/categories",
        categoryDropdown: "/category-dropdown",
        facilities: "/facilities",

        // Dashboards
        userDashboard: "/dashboard",
        userDashboardAnalytics: "/dashboard/analytics",
        ownerDashboard: "/owner/dashboard",
        managerDashboard: "/manager/dashboard",
        adminDashboard: "/admin/dashboard",
        superAdminDashboardAnalytics: "/admin/dashboard/analytics",
        adminDashboardAnalytics: "/owner/dashboard/analytics",
        managerDashboardAnalytics: "/manager/dashboard/analytics",
        adminDropdown: "/user-dropdown",

        // Bookings
        bookings: "/bookings",
        adminBookings: "/admin/bookings",

        // Reviews & testimonials
        reviews: "/reviews",
        reviewTestimonials: "/reviews/testimonials",
        reviewEligibility: "/bookings/:bookingId/reviews/eligibility",
        reviewCreate: "/bookings/:bookingId/reviews",
        reviewHide: "/reviews/:reviewId/hide",
        reviewUnhide: "/reviews/:reviewId/unhide",
        reviewReply: "/reviews/:reviewId/reply",
        managerReviews: "/manager/reviews",

        // Invoices & receipts
        invoices: "/invoices",
        bookingInvoiceDownload: "/bookingInvoice/:id/download",
        paymentReceiptDownload: "/payments/:paymentId/receipt",

        // Users
        users: "/users",
        usersSearch: "/users/search",
        usersByPhone: "/users/by-phone",

        // Owner — slot times, turfs, managers, packages, pricing, slots
        ownerSlotTime: "/owner/slot-times",
        ownerSlotTimeDropdown: "/owner/slot-times/dorpdown",
        ownerTurfs: "/owner/turfs",
        ownerManagerAssignmentList: "/owner/turfs/:turfId/managers",
        ownerManagerAssignment: "/owner/turfs/:turfId/managers/:managerId",
        ownerManagerPermissions: "/owner/turfs/:turfId/managers/:managerId/permissions",
        ownerManagerStatus: "/owner/turfs/:turfId/managers/:managerId/status",
        ownerManagerNidImage: "/owner/turfs/:turfId/managers/:managerId/nid-image",
        ownerPackages: "/owner/packages",
        ownerPricing: "/owner/pricing",
        ownerSlots: "/owner/slots",
        managers: "/owner/managers",

        // Owner — content & public landing page
        ownerContent: "/owner/content",
        ownerLanding: "/owners/:ownerId/landing",

        // Manager — turf slots
        managerTurfSlots: "/manager/turfs/:turfId/slots",
        managerSlot: "/manager/slots/:slotId",

        // Super Admin — turfs
        superAdminTurfs: "/super-admin/turfs",
        superAdminTurfStatus: "/super-admin/turfs/:turfId/status",

        // Payouts & refunds
        refunds: "/refunds",
        payouts: "/payouts",

        // User ledger (super admin)
        userLedgerUsers: "/admin/user-ledger/users",
        userLedgerReport: "/admin/user-ledger/report",
        userLedgerReportPdf: "/admin/user-ledger/report/pdf",

        // Admin ledger (super admin ↔ admin/owner)
        adminLedgerAdmins: "/super-admin/ledger/admins",
        adminLedgerReport: "/super-admin/ledger/report",
        adminLedgerReportPdf: "/super-admin/ledger/report/pdf",

    },
    // ─────────────────────────── Locations ───────────────────────────
    locations: {
        divisions: "/locations/divisions",
        districts: "/locations/districts",
        thanas: "/locations/thanas",
        areas: "/locations/areas",
    },
    // ─────────────────────────── Subscription ───────────────────────────
    subscription: {
        // Super Admin — plans
        plansPricing: "/plans-pricing",
        allSubscription: "/all-subscriptions",
        subscriptionLogs: "/subscription-logs",
        subscriptionInvoiceDownload: "/subscription-invoices/:id/download",

        // Public / Owner plans
        subsCriptionPlans: "/subscription-plans",
        mySubscription: "/my-subscription",
        subscriptionHistory: "/subscription/history",
        planById: "/subscription-plans/:planId",
        freeTrialInfo: "/subscription-plans/free-trial",

        // Super Admin — subscriptions
        updateSubcriptionBySuperAdmin: "/subscriptions/super-admin/:subscriptionId",

    },
    // ─────────────────────────── Auth & Profile ───────────────────────────
    auth: {
        // Auth
        register: "/auth/register",
        login: "/auth/login",
        me: "/auth/me",
        refreshToken: "/auth/refresh-token",
        changePassword: "/auth/change-password",
        logout: "/auth/logout",
        verifyEmail: "/auth/verify-email",
        setupEmail: "/auth/phone-login/setup-email",
        forgotPassword: "/auth/forget-password",
        resetPassword: "/auth/reset-password",
        resendVerificationOtp: "/auth/resend-verification-otp",
        googleLogin: "/auth/login/google",

        // Owner profile & applications
        ownerProfile: "/owner-profile",
        ownerProfileSubmit: "/owner-profile/submit",
        ownerApplications: "/owner-applications",

        // User profile
        userProfileImage: "/auth/user/profile/image",
        userProfile: "/auth/user/profile",
    },
    // ─────────────────────────── Contact ───────────────────────────
    setupAccount: {
        groups: "/setup-account/groups",
        groupsDropdown: "/setup-account/groups/dropdown",
        categorizationDropdown: "/setup-account/categorization/dropdown",
        subGroups: "/setup-account/sub-groups",
        subGroupsDropdown: "/setup-account/sub-groups/dropdown",
        subGroupsNextCode: "/setup-account/sub-groups/next-code",
        controls: "/setup-account/controls",
        controlsDropdown: "/setup-account/controls/dropdown",
        controlsNextCode: "/setup-account/controls/next-code",
        subsidiaries: "/setup-account/subsidiaries",
        subsidiariesDropdown: "/setup-account/subsidiaries/dropdown",
        subsidiariesNextCode: "/setup-account/subsidiaries/next-code",
        accounts: "/setup-account/accounts",
        chartOfAccountsReportPdf: "/setup-account/chart-of-accounts/report/pdf",
    },
    contact: {
        send: "/contact",
    },
    // ─────────────────────────── Payments ───────────────────────────
    payments: {
        // Invoices & payments
        invoices: "/invoices",
        invoiceByBooking: "/bookings/:bookingId/invoice",
        invoicePayments: "/invoices/:invoiceId/payments",
        paymentStatus: "/payments/:paymentId/status",

        // SSLCommerz (subscription)
        subscriptionPayment: {
            initiateSubscription: "/subscription/initiate",
            freeSubscriptionOffer: "/subscription/free-offer",
            ipn: "/subscription/ipn",
            validate: "/subscription/payment/validate/:valId",
            querySession: "/subscription/transaction/query/session/:sessionKey",
            queryTransaction: "/subscription/transaction/query/tran-id/:tranId",
        },
    },
} as const;
