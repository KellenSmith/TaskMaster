import "dotenv/config";
import { PrismaClient } from "./generated/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { withAccelerate } from "@prisma/extension-accelerate";

const getPrismaClient = () => {
    const client = process.env.ACCELERATE_DATABASE_URL
        ? new PrismaClient({ accelerateUrl: process.env.ACCELERATE_DATABASE_URL })
        : new PrismaClient({
              adapter: new PrismaPg({ connectionString: process.env.DIRECT_DATABASE_URL }),
          });

    return client.$extends(withAccelerate());
};

const globalForPrisma = global as typeof global & { prisma?: ReturnType<typeof getPrismaClient> };

const prisma = globalForPrisma.prisma || getPrismaClient();
globalForPrisma.prisma = prisma;

export type TransactionClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export { prisma };
