const bcrypt = require('bcryptjs');

module.exports = (app, prisma) => {
  const tampil = (res, pesan) => res.render('password', { pesan });

  app.get('/password', (req, res) => {
    if (!req.session.role) return res.redirect('/login');
    tampil(res, '');
  });

  app.post('/password', async (req, res) => {
    if (!req.session.role) return res.redirect('/login');
    const lama = String(req.body.lama || '');
    const baru = String(req.body.baru || '');
    const ulang = String(req.body.ulang || '');

    const user = await prisma.user.findFirst({
      where: { role: req.session.role, kelasId: req.session.kelasId ?? null },
    });
    if (!user || !(await bcrypt.compare(lama, user.passwordHash))) return tampil(res, 'Password lama salah');
    if (baru.length < 10) return tampil(res, 'Password baru minimal 10 karakter');
    if (baru !== ulang) return tampil(res, 'Ulangan password tidak sama');

    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(baru, 10) } });
    tampil(res, 'Password berhasil diganti');
  });
};