const fs = require('fs');
const multer = require('multer');

const jenis = { 'image/jpeg': '.jpg', 'image/png': '.png', 'application/pdf': '.pdf' };
const upload = multer({
  storage: multer.diskStorage({
    destination: 'uploads',
    filename: (req, file, cb) => cb(null, Date.now() + '-' + Math.round(Math.random() * 1e9) + jenis[file.mimetype]),
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, Object.hasOwn(jenis, file.mimetype)),
}).single('bukti');

module.exports = (app, prisma, wajibBendahara) => {
  app.post('/setoran', wajibBendahara, (req, res, next) => {
    upload(req, res, async (err) => {
      const gagal = async (error) => {
        if (req.file) fs.unlink(req.file.path, () => {});
        const daftarKelas = await prisma.kelas.findMany({ orderBy: { id: 'asc' } });
        res.render('setoran', { daftarKelas, error });
      };
      try {
        if (err) return await gagal('Gagal unggah. Ukuran maksimal 2 MB.');
        const kelasId = Number(req.body.kelasId);
        const periode = String(req.body.periode || '');
        if (!kelasId || !/^\d{4}-(0[1-9]|1[0-2])$/.test(periode) || !req.file) {
          return await gagal('Lengkapi data dan unggah bukti (JPG, PNG, atau PDF).');
        }
        await prisma.transaksi.create({
          data: { jenis: 'pemasukan', nominal: 10000, keterangan: 'Setoran kas ' + periode,
                  kelasId, periode, bukti: req.file.filename },
        });
        res.redirect('/');
      } catch (e) {
        if (e.code === 'P2002') return gagal('Kelas ini sudah membayar untuk bulan tersebut');
        next(e);
      }
    });
  });
};