# Sbirka (`sbirka-app`)

## Chosen project
A full-stack social hangout and group coordination web application built for **Render** with a **Neon (PostgreSQL)** database.

## Goals
- Friends log in, manage friendships, create hangouts and persistent or disposable groups, view hangout history, and chat in real time via Socket.IO.
- Organizers and co-organizers add accepted friends to groups, manage group roles, and schedule hangouts; platform admins manage users and admin promotion requests without reading private or group chat messages.

## Out of scope
- Payments: all hangouts and group features are free of charge.
- Native mobile app: a responsive web UI that fits desktop and phone screens.
- Automated email/SMS billing or paid subscription tiers.

## Technical constraints
- Monorepo (`/client` and `/server`) with React + TypeScript + Vite on the frontend and Node.js + Express/Fastify + TypeScript + Socket.IO on the backend.
- PostgreSQL (Neon) with Prisma ORM (`schema.prisma`, migrations, seed script, and pooled `DATABASE_URL`).
- Passwords are persisted only as `bcrypt` or `argon2` hashes, never in readable form.
- After registration/onboarding, only `avatarUrl` is editable; `username`, `firstName`, `lastName`, `age`, and `email` remain read-only on both frontend and backend.
- Users can only DM or add users to a group/hangout if they have an `ACCEPTED` friendship.
- Admins can list users, delete user accounts, view group metadata, and approve/reject pending `ADMIN` requests, but have zero API/controller access to direct or group chat message contents.

## AI-assisted feature
- Optional poster/invite extraction (if enabled): invoked exclusively from a dedicated backend service module; processes only uploaded image data with no member chat data sent.
- Failure behavior: missing keys, timeouts, or rate limits leave form fields empty with a clear manual-entry note; nothing is saved until explicitly submitted.

## Authentication
- Local accounts: email + password stored as a `bcrypt` or `argon2` hash, with JWT delivered via HTTP-only cookie or Bearer token.
- External provider: Google OAuth 2.0 login/signup handled on the server, prompting new Google users to complete required profile fields (`username`, `age`, etc.) on first login.
- Account linking: matched safely by verified account identity so unverified addresses cannot hijack existing accounts.

## Real-time & group coordination rules
- Direct messages (1-on-1) and group chats run over Socket.IO and persist in PostgreSQL (`DirectMessage`, `GroupMessage`) with history loaded on join.
- `PERSISTENT` groups stay open for ongoing chat and future hangouts; `DISPOSABLE` groups automatically transition to `ARCHIVED` once completed, and any member can restore an `ARCHIVED` group back to `ACTIVE` (making chat writable again).
- Group roles are `ORGANIZER` (at most 1 by default, or 0 if created with *"No single organizer (Co-organizers & Friends only)"* where creator starts as `CO_ORGANIZER`), `CO_ORGANIZER` (can promote `FRIEND`s, add friends, remove `FRIEND`s, and voluntarily self-demote to `FRIEND`), and `FRIEND`.

## UI
Built with React, TypeScript, Vite, and Tailwind CSS. Core views cover Auth/Onboarding, Profile (avatar-only edit), Friends & Search, Hangouts & Groups (creation modal, hangout history, roles, archive/restore), Real-Time Chat (DMs + Group chats), and Admin Dashboard.

## Acceptance criteria
- [AC-1] A user with `FRIEND` role registers with unique `username` and `email`, `password`, `firstName`, `lastName`, `age`, and optional `avatarUrl`.
- [AC-2] After onboarding, attempting to update `username`, `firstName`, `lastName`, `age`, or `email` via API or UI is rejected/read-only, while updating `avatarUrl` succeeds.
- [AC-3] A user can only send direct messages or add another user to a group/hangout when an `ACCEPTED` friendship exists between them.
- [AC-4] Creating a hangout records `location`, `dateTime`, optional `description`, and `status` (`UPCOMING`, `COMPLETED`, `CANCELLED`), and links it to a group's chronological hangout history.
- [AC-5] A `DISPOSABLE` group becomes `ARCHIVED` when its hangout is completed, blocks new group chat messages while `ARCHIVED`, and returns to `ACTIVE` when any member restores it.
- [AC-6] A group has at most one `ORGANIZER` by default, or zero organizers when created with *"No single organizer (Co-organizers & Friends only)"* (creator starts as `CO_ORGANIZER`); a `CO_ORGANIZER` can voluntarily demote themselves to `FRIEND` but cannot demote or remove another `CO_ORGANIZER`.
- [AC-7] An `ADMIN` can list/delete users, view group metadata, and approve/reject pending `ADMIN` promotion requests, while any request by an `ADMIN` to read private or group chat messages is denied.
- [AC-8] Socket.IO persists direct and group messages in PostgreSQL and loads message history when joining a conversation or group.

### Slice 1: Auth, Friends, and Hangout Groups
- [AC-9] Unauthenticated visitors are redirected to sign in, and seeded accounts can log in and browse groups and upcoming hangouts.
- [AC-10] A user can send, accept, decline, or cancel friend requests, search by exact or partial `username`, and remove friends.
- [AC-11] Deleting a user or group in PostgreSQL removes or updates dependent records according to schema constraints without orphaned broken views.

## Traceability
| Criterion | Test / Deliverable |
| --- | --- |
| AC-1 – AC-11 | Prisma schema (`sbirka-app`), REST + Socket.IO API integration tests, and UI flows |

## Spec vs result
- Passed: Adapted the `sbirka-app` full-stack social hangout & group coordination specification into the target structured spec format.
- Missed: Code files, `schema.prisma`, and deployment configs were not generated yet in this pass—only the restructured `spec.md` was requested.
- Changed: Reorganized all requirements into the structured sections (`Chosen project`, `Goals`, `Out of scope`, `Technical constraints`, `AI-assisted feature`, `Authentication`, `UI`, `Acceptance criteria`, `Traceability`, `Spec vs result`) while preserving every domain rule from `sbirka-app`.
