import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // Seed a health check record to verify the table works
  // No real personal data used (US-006 AC)
  await prisma.systemHealth.upsert({
    where: { id: 1 },
    update: { status: 'seeded' },
    create: { status: 'seeded' },
  });

  console.log('Seed completed');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
