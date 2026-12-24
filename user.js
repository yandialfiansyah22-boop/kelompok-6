const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('rahasia123', 10);
  await prisma.user.upsert({
    where: { username: 'bendahara' },
    update: {},
    create: { username: 'bendahara', passwordHash, role: 'bendahara' },
  });
  console.log('Akun bendahara siap.');
}

main().finally(() => prisma.$disconnect());