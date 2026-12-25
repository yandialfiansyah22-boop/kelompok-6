const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');

module.exports = (app, prisma) => {
  const rp = (n) => 'Rp' + n.toLocaleString('id-ID');

  async function ambilData() {
    const data = await prisma.transaksi.findMany({
      where: { deletedAt: null }, include: { kelas: true }, orderBy: { id: 'asc' },
    });
    let masuk = 0, keluar = 0;
    for (const x of data) {
      if (x.jenis === 'pemasukan') masuk += x.nominal;
      else keluar += x.nominal;
    }
    const baris = data.map((x) => ({
      tanggal: x.tanggal.toLocaleDateString('id-ID'),
      jenis: x.jenis,
      kelas: x.kelas ? x.kelas.kodeKelas : '-',
      keterangan: x.keterangan,
      nominal: x.nominal,
    }));
    return { baris, masuk, keluar };
  }

  app.get('/laporan/pdf', async (req, res) => {
    const { baris, masuk, keluar } = await ambilData();
    res.attachment('laporan-infokas.pdf');
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    doc.pipe(res);
    doc.fontSize(16).text('Laporan Kas INFOKAS', { align: 'center' });
    doc.moveDown().fontSize(10);
    doc.text('Pemasukan: ' + rp(masuk));
    doc.text('Pengeluaran: ' + rp(keluar));
    doc.text('Saldo: ' + rp(masuk - keluar));
    doc.moveDown();
    for (const b of baris) {
      doc.text([b.tanggal, b.jenis, b.kelas, rp(b.nominal), b.keterangan].join('  |  '));
    }
    doc.end();
  });

  app.get('/laporan/excel', async (req, res) => {
    const { baris, masuk, keluar } = await ambilData();
    const buku = new ExcelJS.Workbook();
    const lembar = buku.addWorksheet('Laporan');
    lembar.columns = [
      { header: 'Tanggal', key: 'tanggal', width: 14 },
      { header: 'Jenis', key: 'jenis', width: 14 },
      { header: 'Kelas', key: 'kelas', width: 10 },
      { header: 'Keterangan', key: 'keterangan', width: 36 },
      { header: 'Nominal', key: 'nominal', width: 14 },
    ];
    lembar.addRows(baris);
    lembar.addRow({});
    lembar.addRow({ keterangan: 'Total pemasukan', nominal: masuk });
    lembar.addRow({ keterangan: 'Total pengeluaran', nominal: keluar });
    lembar.addRow({ keterangan: 'Saldo', nominal: masuk - keluar });
    lembar.getRow(1).font = { bold: true };
    lembar.getColumn('nominal').numFmt = '#,##0';
    res.attachment('laporan-infokas.xlsx');
    await buku.xlsx.write(res);
    res.end();
  });
};