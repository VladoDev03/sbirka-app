import { PrismaClient, UserRole } from "@prisma/client";
import bcrypt from "bcrypt";

const db = new PrismaClient();

async function main() {
  const password = process.env.SEED_PASSWORD;
  if (!password) throw new Error("SEED_PASSWORD is required");
  const passwordHash = await bcrypt.hash(password, 12);
  const make = (username: string, role: UserRole = "FRIEND") =>
    db.user.upsert({
      where: { username },
      update: {},
      create: { username, role, passwordHash, email: `${username}@example.com`,
        firstName: username, lastName: "Demo", age: 25 },
    });

  await make("admin", "ADMIN");
  const maria = await make("maria");
  const ivan = await make("ivan");
  await db.friendship.upsert({
    where: { requesterId_addresseeId: { requesterId: maria.id, addresseeId: ivan.id } },
    update: {},
    create: { requesterId: maria.id, addresseeId: ivan.id, status: "ACCEPTED" },
  });
  await db.group.upsert({
    where: { id: "seed-group" },
    update: {},
    create: {
      id: "seed-group", name: "Friday crew", type: "PERSISTENT", createdById: maria.id,
      members: { create: [{ userId: maria.id, role: "ORGANIZER" }, { userId: ivan.id }] },
      hangouts: { create: { location: "South Park", createdById: maria.id,
        dateTime: new Date(Date.now() + 7 * 864e5) } },
    },
  });
}

main().finally(() => db.$disconnect());
