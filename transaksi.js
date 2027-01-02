const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  if (await prisma.transaksi.count() > 0) {
    console.log('Data transaksi sudah ada.');
    return;
  }

  const semuaKelas = await prisma.kelas.findMany();

  for (const k of semuaKelas) {
    await prisma.transaksi.create({
      data: { jenis: 'pemasukan', nominal: 10000, keterangan: 'Setoran kas', kelasId: k.id },
    });
  }

  await prisma.transaksi.create({
    data: { jenis: 'pengeluaran', nominal: 25000, keterangan: 'Contoh beli perlengkapan' },
  });

  console.log('Transaksi contoh berhasil dibuat.');
}

main().finally(() => prisma.$disconnect());