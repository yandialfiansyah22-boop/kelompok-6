const fs = require('fs');
const path = require('path');
const nama = { kelas: 'Kelas', transaksi: 'Transaksi', user: 'User', pembayaran: 'Pembayaran' };
const folder = 'prisma/migrations';

for (const d of fs.readdirSync(folder)) {
  const file = path.join(folder, d, 'migration.sql');
  if (!fs.existsSync(file)) continue;
  const lama = fs.readFileSync(file, 'utf8');
  const baru = lama.replace(/(TABLE|REFERENCES|ON) `(kelas|transaksi|user|pembayaran)`/g,
    (_, kata, t) => kata + ' `' + nama[t] + '`');
  if (baru !== lama) {
    fs.writeFileSync(file, baru);
    console.log('Diperbaiki:', d);
  }
}