const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
  const [username, baru] = process.argv.slice(2);
  if (!username || !baru || baru.length < 10) {
    console.log('Cara pakai: node ganti-password.js username password (minimal 10 karakter)');
    return;
  }
  await prisma.user.update({
    where: { username },
    data: { passwordHash: await bcrypt.hash(baru, 10) },
  });
  console.log('Password ' + username + ' berhasil diganti.');
}

main().finally(() => prisma.$disconnect());