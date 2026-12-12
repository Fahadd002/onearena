# TrufBook — Frontend

This directory is the Next.js frontend of the TrufBook turf booking platform.

**Read `../AGENTS.md` first.** It contains the repository-wide rules, the shared API response
contract, and the backend conventions.

## Frontend skill

For detailed frontend structure and conventions, load the `turfbook-frontend` Agent Skill:

`.github/skills/turfbook-frontend/SKILL.md`

## Quick reference

- Stack: Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4, TanStack Query v5,
  Axios, React Hook Form, Zod, Radix UI, lucide-react, sonner, Bun.
- Pages: `page.tsx` (Server Component + `metadata`) + `pageClient.tsx` (`"use client"`).
- Route groups: `(authRouteGroup)`, `(commonLayout)`, `(dashboardLayout)` (with
  `(commonProtectedLayout)`).
- Endpoints: never hardcode URLs — add to `API_ENDPOINTS` in `src/lib/api/config.ts`.
- Client calls: `httpClient` from `@/lib/axios/httpClient` + TanStack Query with a scoped
  `queryKey`, e.g. `["turfs", { search, page, limit }]`.
- Server-side calls: `"use server"` services in `src/services/` using `SERVER_API_BASE_URL`.
- Auth: httpOnly cookies only, never localStorage. New protected routes must also be registered in
  `src/lib/authUtils.ts` so `src/proxy.ts` guards them.
- Commands: `bun run dev`, `bun run build`, `bun run lint`.