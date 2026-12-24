const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const daftar = [
    { angkatan: 2026, semester: 'I' },
    { angkatan: 2025, semester: 'III' },
    { angkatan: 2024, semester: 'V' },
  ];

  const data = [];
  for (const d of daftar) {
    for (const huruf of ['A', 'B', 'C']) {
      data.push({
        kodeKelas: `IF ${d.semester} ${huruf}`,
        angkatan: d.angkatan,
        kelas: huruf,
      });
    }
  }

  await prisma.kelas.createMany({ data, skipDuplicates: true });
  console.log('Jumlah kelas:', await prisma.kelas.count());
}

main().finally(() => prisma.$disconnect());