---
name: 00-opshelm-constitution
description: This is a new rule
---
# OpsHelm Project Constitution (Binding)

## Mission
OpsHelm is a lightweight, shop-scoped operational brain for a granite/stone fabrication shop. It is not an ERP. It must stay lighter than a whiteboard while capturing real shop-floor reality.

## Non-negotiables
- Multi-tenant: every read/write is scoped by `Scope = { teamId, shopId }` (business workspace); never by user alone.
- Append-only events are the source of truth. No destructive edits to operational history.
- Current state is derived via projections (replay/project events).
- AI is advisory only: it outputs `AISuggestion` proposals/questions with optional `proposedEvent`. Humans confirm; only then do events append.
- Missing data is normal: missing inputs become flags/questions (soft blockers), not hard blockers that halt work.
- Roles only: Owner / Lead / Contributor. Avoid RBAC sprawl.
- Avoid ERP features: no costing, inventory, purchasing, timesheets, or complex scheduling.

## Stack (do not debate)
- React + Vite + TypeScript
- Mantine + @mantine/hooks + @mantine/notifications
- React Router
- React Query (server state)
- Zustand (UI-only transient state)
- Firebase Auth + Firestore
- Optional: Firebase Cloud Functions (invite redemption, proposal generation)
- Gemini: allowed ONLY for proposal generation; never writes operational state directly.

## Code location
- App: `./opshelm/app`
- All code: `./opshelm/app/src`

## Build discipline
After meaningful changes:
- Run `npm run build` in `opshelm/app` and fix errors before declaring done.
