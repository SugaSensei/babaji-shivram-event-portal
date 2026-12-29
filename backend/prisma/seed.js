import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const seed = async () => {
  const [adminPassword, userPassword] = await Promise.all([
    bcrypt.hash("Admin@123", 10),
    bcrypt.hash("User@123", 10),
  ]);

  await prisma.user.upsert({
    where: { username: "admin" },
    update: {},
    create: { username: "admin", passwordHash: adminPassword, role: "ADMIN" },
  });

  await prisma.user.upsert({
    where: { username: "user" },
    update: {},
    create: { username: "user", passwordHash: userPassword, role: "USER" },
  });

  const categories = ["Technology", "Career", "Community"];
  for (const name of categories) {
    const existing = await prisma.category.findFirst({
      where: { name, parentId: null },
    });
    if (!existing) {
      await prisma.category.create({ data: { name } });
    }
  }

  console.log("Seed complete: admin/Admin@123, user/User@123");
};

seed()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
