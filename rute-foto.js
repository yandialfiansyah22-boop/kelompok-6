const multer = require('multer');

module.exports = (app) => {
  const hanyaAdmin = (req, res, next) =>
    req.session.role === 'bendahara' ? next() : res.redirect('/login');

  const upload = multer({
    storage: multer.diskStorage({
      destination: 'public/img',
      filename: (req, file, cb) => cb(null, 'foto' + req.params.no + '.jpg'),
    }),
    limits: { fileSize: 3 * 1024 * 1024 },
    fileFilter: (req, file, cb) => cb(null, file.mimetype === 'image/jpeg'),
  }).single('foto');

  app.get('/foto', hanyaAdmin, (req, res) => res.render('foto', { pesan: '' }));

  app.post('/foto/:no', hanyaAdmin, (req, res) => {
    if (!['1', '2', '3'].includes(req.params.no)) return res.sendStatus(404);
    upload(req, res, (err) => {
      const ok = !err && req.file;
      res.render('foto', { pesan: ok ? 'Foto berhasil diganti' : 'Gagal. Pakai file JPG, maksimal 3 MB.' });
    });
  });
};