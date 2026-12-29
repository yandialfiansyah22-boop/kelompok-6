const path = require('path');
const fs = require('fs');
const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');

const BIRU = '#14277F', HIJAU = '#00853F', MERAH = '#C2412D';
const rp = (n) => (n < 0 ? '-Rp' : 'Rp') + Math.abs(n).toLocaleString('id-ID');
const tgl = (d) => d.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Jakarta' });
const sekarang = () => new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });

const judulLaporan = (kelas) => (kelas ? 'LAPORAN SETORAN KELAS ' + kelas.kodeKelas : 'LAPORAN KAS HMIF');
const namaFile = (kelas) => (kelas ? 'setoran-' + kelas.kodeKelas.toLowerCase().replaceAll(' ', '-') : 'laporan-kas-infokas');

module.exports = (app, prisma) => {
  // ?kelas=ID untuk laporan satu kelas, tanpa itu untuk semua transaksi
  async function ambilKelas(req) {
    if (!req.query.kelas) return null;
    return prisma.kelas.findUnique({ where: { id: Number(req.query.kelas) || 0 } });
  }

  async function ambilData(kelas) {
    const data = await prisma.transaksi.findMany({
      where: { deletedAt: null, ...(kelas && { kelasId: kelas.id }) }, include: { kelas: true }, orderBy: [{ tanggal: 'asc' }, { id: 'asc' }],
    });
    let masuk = 0, keluar = 0;
    const baris = data.map((x, i) => {
      const m = x.jenis === 'pemasukan' ? x.nominal : 0;
      const k = x.jenis === 'pemasukan' ? 0 : x.nominal;
      masuk += m; keluar += k;
      return { no: i + 1, tanggal: tgl(x.tanggal), keterangan: x.keterangan,
               kelas: x.kelas ? x.kelas.kodeKelas : '-', masuk: m, keluar: k, saldo: masuk - keluar };
    });
    return { baris, masuk, keluar, saldo: masuk - keluar };
  }

  app.get('/laporan/pdf', async (req, res, next) => {
    try {
      const kelas = await ambilKelas(req);
      if (req.query.kelas && !kelas) return res.status(404).send('Kelas tidak ditemukan');
      const { baris, masuk, keluar, saldo } = await ambilData(kelas);
      res.attachment(namaFile(kelas) + '.pdf');
      const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true });
      doc.pipe(res);

      // Kop laporan
      const logo = path.join(__dirname, 'public/img/logo-hmif.jpg');
      if (fs.existsSync(logo)) { try { doc.image(logo, 40, 36, { width: 52 }); } catch (e) { console.log('Logo dilewati'); } }
      doc.font('Helvetica-Bold').fontSize(16).fillColor(BIRU).text(judulLaporan(kelas), 40, 40, { width: 515, align: 'center' });
      doc.font('Helvetica').fontSize(10).fillColor('#333333')
        .text('Himpunan Mahasiswa Informatika - STT Cipasung', { width: 515, align: 'center' })
        .text('Dicetak: ' + sekarang(), { width: 515, align: 'center' });
      doc.moveTo(40, 96).lineTo(555, 96).lineWidth(2).strokeColor(HIJAU).stroke();

      // Ringkasan
      const ringkasan = kelas
        ? [['Total setoran', rp(masuk), HIJAU], ['Jumlah pembayaran', baris.length + ' kali', BIRU]]
        : [['Total pemasukan', rp(masuk), HIJAU], ['Total pengeluaran', rp(keluar), MERAH], ['Saldo akhir', rp(saldo), BIRU]];
      ringkasan.forEach(([judul, nilai, warna], i) => {
        const x = 40 + i * 175;
        doc.rect(x, 108, 165, 44).fill(warna);
        doc.fillColor('#FFFFFF').font('Helvetica').fontSize(9).text(judul, x + 10, 116);
        doc.font('Helvetica-Bold').fontSize(14).text(nilai, x + 10, 130);
      });

      // Tabel
      const kolom = [['No', 28, 'center'], ['Tanggal', 62, 'left'], ['Keterangan', 154, 'left'], ['Kelas', 46, 'left'],
                     ['Masuk', 72, 'right'], ['Keluar', 72, 'right'], ['Saldo', 81, 'right']];
      let y = 168;
      function gambar(isi, tinggi, latar, warna, tebal) {
        if (latar) doc.rect(40, y, 515, tinggi).fill(latar);
        let x = 40;
        kolom.forEach(([, lebar, rata], i) => {
          doc.font(tebal ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5).fillColor(warna)
            .text(isi[i], x + 4, y + 6, { width: lebar - 8, align: rata, height: tinggi - 8, ellipsis: true });
          x += lebar;
        });
        y += tinggi;
        doc.moveTo(40, y).lineTo(555, y).lineWidth(0.5).strokeColor('#D5DCEB').stroke();
      }
      const kepala = () => gambar(kolom.map((k) => k[0]), 22, BIRU, '#FFFFFF', true);
      kepala();
      baris.forEach((b, i) => {
        doc.font('Helvetica').fontSize(8.5);
        const tinggi = Math.min(60, Math.max(20, doc.heightOfString(b.keterangan, { width: 146 }) + 11));
        if (y + tinggi > 790) { doc.addPage(); y = 40; kepala(); }
        gambar([String(b.no), b.tanggal, b.keterangan, b.kelas,
                b.masuk ? rp(b.masuk) : '-', b.keluar ? rp(b.keluar) : '-', rp(b.saldo)],
               tinggi, i % 2 ? '#F1F4FA' : null, '#111111', false);
      });
      if (y + 22 > 790) { doc.addPage(); y = 40; }
      gambar(['', '', 'TOTAL', '', rp(masuk), rp(keluar), rp(saldo)], 22, '#E3F2E9', '#111111', true);

      // Nomor halaman
      const { count } = doc.bufferedPageRange();
      for (let i = 0; i < count; i++) {
        doc.switchToPage(i);
        doc.page.margins.bottom = 0;
        doc.font('Helvetica').fontSize(8).fillColor('#777777')
          .text(`Halaman ${i + 1} dari ${count}`, 40, 815, { width: 515, align: 'right', lineBreak: false });
      }
      doc.end();
    } catch (e) { next(e); }
  });

  app.get('/laporan/excel', async (req, res, next) => {
    try {
      const kelas = await ambilKelas(req);
      if (req.query.kelas && !kelas) return res.status(404).send('Kelas tidak ditemukan');
      const { baris, masuk, keluar, saldo } = await ambilData(kelas);
      const buku = new ExcelJS.Workbook();
      const s = buku.addWorksheet('Laporan Kas', {
        views: [{ state: 'frozen', ySplit: 5 }],
        pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '5:5' },
      });
      [6, 14, 42, 12, 16, 16, 18].forEach((w, i) => { s.getColumn(i + 1).width = w; });

      [judulLaporan(kelas), 'Himpunan Mahasiswa Informatika - STT Cipasung', 'Dicetak: ' + sekarang()].forEach((t, i) => {
        s.mergeCells(i + 1, 1, i + 1, 7);
        const c = s.getCell(i + 1, 1);
        c.value = t;
        c.alignment = { horizontal: 'center' };
        c.font = i === 0 ? { bold: true, size: 16, color: { argb: 'FF14277F' } } : { size: 11 };
      });

      const garis = { style: 'thin', color: { argb: 'FFBFC8DD' } };
      const isi = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
      function tulis(nomor, nilai, gaya = {}) {
        nilai.forEach((v, i) => {
          const c = s.getCell(nomor, i + 1);
          c.value = v;
          c.border = { top: garis, bottom: garis, left: garis, right: garis };
          c.alignment = { vertical: 'middle', wrapText: i === 2, horizontal: i === 0 ? 'center' : undefined };
          if (i >= 4) c.numFmt = '"Rp"#,##0;-"Rp"#,##0';
          if (gaya.font) c.font = gaya.font;
          if (gaya.fill) c.fill = gaya.fill;
        });
      }
      tulis(5, ['No', 'Tanggal', 'Keterangan', 'Kelas', 'Pemasukan', 'Pengeluaran', 'Saldo'],
            { font: { bold: true, color: { argb: 'FFFFFFFF' } }, fill: isi('FF14277F') });
      baris.forEach((b, i) => tulis(6 + i, [b.no, b.tanggal, b.keterangan, b.kelas, b.masuk, b.keluar, b.saldo],
            i % 2 ? { fill: isi('FFF1F4FA') } : {}));
      tulis(6 + baris.length, ['', '', 'TOTAL', '', masuk, keluar, saldo], { font: { bold: true }, fill: isi('FFE3F2E9') });
      if (baris.length) s.autoFilter = { from: 'A5', to: { row: 5 + baris.length, column: 7 } };

      res.attachment(namaFile(kelas) + '.xlsx');
      await buku.xlsx.write(res);
      res.end();
    } catch (e) { next(e); }
  });
};