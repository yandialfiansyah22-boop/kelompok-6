const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  for (const k of await prisma.kelas.findMany({ orderBy: { id: 'asc' } })) {
    const username = k.kodeKelas.toLowerCase().replaceAll(' ', '-');
    const password = crypto.randomBytes(5).toString('hex');
    const data = { passwordHash: await bcrypt.hash(password, 10), role: 'kelas', kelasId: k.id };
    await prisma.user.upsert({ where: { username }, update: data, create: { username, ...data } });
    console.log(username, password);
  }
}

main().finally(() => prisma.$disconnect());