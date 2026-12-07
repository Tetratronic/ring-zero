import { resolve } from "node:path";
import * as dotenv from "dotenv";
import { GlobalRole, PrismaClient } from "@prisma/client";
import * as bcrypt from "bcrypt";
import { AdminSeedConfig, getAdminSeedConfig } from "../src/prisma/seed-options";

// Load root .env as a fallback without overriding already-set variables (Docker, Makefile, apps/api/.env).
dotenv.config({ path: resolve(__dirname, "../../../.env") });

const prisma = new PrismaClient();

const CATEGORIES = [
  { name: "CTF", slug: "ctf", description: "Competitions, team recruitment, and challenge discussions" },
  { name: "News", slug: "news", description: "Cybersecurity news, vulnerabilities, and advisories" },
  { name: "Learning", slug: "learning", description: "Courses, books, videos, repos, and tools" },
  { name: "General", slug: "general", description: "Everything that doesn't fit elsewhere" },
  { name: "Team", slug: "team", description: "Posts published by a CTF team" },
];

async function seedCategories() {
  for (const category of CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: category,
    });
  }
  console.log(`Seeded ${CATEGORIES.length} categories`);
}

async function seedAdmin(admin: AdminSeedConfig) {
  const passwordHash = await bcrypt.hash(admin.password, 12);

  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ email: admin.email }, { username: admin.username }],
    },
    select: { id: true },
  });

  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: {
        email: admin.email,
        username: admin.username,
        passwordHash,
        role: GlobalRole.ADMIN,
        emailVerified: true,
        profile: {
          upsert: {
            create: { name: admin.username, email: admin.email },
            update: { email: admin.email },
          },
        },
      },
    });
  } else {
    await prisma.user.create({
      data: {
        email: admin.email,
        username: admin.username,
        passwordHash,
        role: GlobalRole.ADMIN,
        emailVerified: true,
        profile: {
          create: { name: admin.username, email: admin.email },
        },
      },
    });
  }

  console.log(`Seeded admin user (${admin.username})`);
}

async function main() {
  const admin = getAdminSeedConfig(process.env);
  await seedCategories();
  await seedAdmin(admin);
}

main()
  .then(() => console.log("Seed Complete"))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
