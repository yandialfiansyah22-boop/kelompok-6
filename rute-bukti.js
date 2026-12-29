module.exports = (app, prisma) => {
  app.get('/bukti/:id', async (req, res) => {
    const t = await prisma.transaksi.findFirst({
      where: { id: Number(req.params.id) || 0, jenis: 'pemasukan', deletedAt: null },
      include: { kelas: true },
    });
    if (!t) return res.status(404).send('Bukti tidak ditemukan');

    const online = t.keterangan.startsWith('Bayar online')
      ? await prisma.pembayaran.findFirst({ where: { kelasId: t.kelasId, periode: t.periode, status: 'lunas' } })
      : null;
    res.render('bukti', { t, online });
  });
};