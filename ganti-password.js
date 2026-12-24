const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
  const baru = process.argv[2];
  if (!baru || baru.length < 10) {
    console.log('Password minimal 10 karakter.');
    return;
  }
  await prisma.user.update({
    where: { username: 'bendahara' },
    data: { passwordHash: await bcrypt.hash(baru, 10) },
  });
  console.log('Password berhasil diganti.');
}

main().finally(() => prisma.$disconnect());