module.exports = (app, prisma, wajibBendahara) => {
  const cari = (id) => prisma.transaksi.findUnique({ where: { id: Number(id) || 0 }, include: { kelas: true } });
  const online = (t) => t.keterangan.startsWith('Bayar online');
  const daftar = () => prisma.kelas.findMany({ orderBy: { id: 'asc' } });

  app.get('/ubah/:id', wajibBendahara, async (req, res) => {
    const t = await cari(req.params.id);
    if (!t || t.deletedAt) return res.status(404).send('Data tidak ditemukan');
    if (online(t)) return res.status(400).send('Pembayaran online tidak bisa diedit karena sudah dikonfirmasi Xendit.');
    res.render('ubah', { t, daftarKelas: await daftar(), error: '' });
  });

  app.post('/ubah/:id', wajibBendahara, async (req, res) => {
    const t = await cari(req.params.id);
    if (!t || t.deletedAt || online(t)) return res.status(400).send('Data tidak bisa diedit');
    const gagal = async (error) => res.render('ubah', { t, daftarKelas: await daftar(), error });
    let data;

    if (t.jenis === 'pemasukan') {
      const kelasId = Number(req.body.kelasId);
      const periode = String(req.body.periode || '');
      if (!kelasId || !/^\d{4}-(0[1-9]|1[0-2])$/.test(periode)) return gagal('Data tidak valid');
      data = { kelasId, periode, keterangan: 'Setoran kas ' + periode };
    } else {
      const keterangan = String(req.body.keterangan || '').trim();
      const nominal = Number(req.body.nominal);
      if (!keterangan || !Number.isInteger(nominal) || nominal <= 0) return gagal('Data tidak valid');
      data = { keterangan, nominal };
    }

    try {
      await prisma.transaksi.update({ where: { id: t.id }, data });
      res.redirect('/');
    } catch (e) {
      if (e.code === 'P2002') return gagal('Kelas ini sudah tercatat membayar untuk bulan itu');
      throw e;
    }
  });

  async function tampilSampah(res, pesan) {
    const data = await prisma.transaksi.findMany({
      where: { deletedAt: { not: null } }, include: { kelas: true }, orderBy: { deletedAt: 'desc' },
    });
    res.render('sampah', { data, pesan });
  }

  app.get('/sampah', wajibBendahara, (req, res) => tampilSampah(res, ''));

  app.post('/pulihkan/:id', wajibBendahara, async (req, res) => {
    const t = await cari(req.params.id);
    if (!t || !t.deletedAt) return res.redirect('/sampah');
    const periode = t.jenis === 'pemasukan' ? (t.keterangan.match(/\d{4}-\d{2}$/) || [null])[0] : null;
    try {
      await prisma.transaksi.update({ where: { id: t.id }, data: { deletedAt: null, periode } });
      res.redirect('/sampah');
    } catch (e) {
      if (e.code === 'P2002') return tampilSampah(res, 'Gagal: bulan itu sudah diisi data lain untuk kelas tersebut.');
      throw e;
    }
  });
};