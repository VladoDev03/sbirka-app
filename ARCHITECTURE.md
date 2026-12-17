# Sbirka architecture

## Folder structure (target; see README for what exists now)
```
sbirka-app/
├── render.yaml  .env.example  README.md  ARCHITECTURE.md
├── server/
│   ├── package.json  tsconfig.json
│   ├── prisma/        schema.prisma  seed.ts  migrations/
│   └── src/
│       ├── index.ts  app.ts  env.ts  db.ts
│       ├── auth/        jwt.ts  google.ts  routes.ts
│       ├── middleware/  requireAuth.ts  requireRole.ts  requireGroupRole.ts  errors.ts
│       ├── domain/      groupPermissions.ts
│       ├── routes/      users.ts friends.ts groups.ts hangouts.ts messages.ts admin.ts
│       └── socket/      index.ts  dm.ts  groupChat.ts
└── client/
    ├── package.json  vite.config.ts  index.html
    └── src/
        ├── main.tsx  App.tsx  api.ts  socket.ts  auth.tsx
        ├── components/  Layout  HangoutModal  MemberList  ChatWindow
        └── pages/       Auth Onboarding Profile Friends Groups Group Messages Admin
```

## Database Schema
![Sbirka database schema](sbirka_db.png)

## Decisions
- One Render web service: Express serves the API, Socket.IO and the built client.
- A Google sign-up gets a short-lived onboarding token; the User row is created only once the profile is complete.
- Usernames and emails are stored lowercase. Ages 13-120.
- Only `avatarUrl` is updatable; the update endpoint rejects any other key.
- Declining, cancelling or unfriending deletes the Friendship row. DM history stays, sending is blocked.
- Zero ORGANIZER rows means a no-organizer group.
- A sole organizer leaving must transfer the role, switch to no-organizer mode, archive or delete.
- If no manager remains, the longest-standing member becomes CO_ORGANIZER. An empty group is deleted.
- A DISPOSABLE group holds one hangout and is archived when it is marked COMPLETED.
- Admin queries never select from the message tables.
- Deleting a user removes their DMs; their group messages remain with no sender.
