const crypto = require('crypto');

module.exports = (app, prisma) => {
  const kunci = () => 'Basic ' + Buffer.from(process.env.XENDIT_SECRET_KEY + ':').toString('base64');

  async function tampil(res, error) {
    const daftarKelas = await prisma.kelas.findMany({ orderBy: { id: 'asc' } });
    res.render('bayar', { daftarKelas, error });
  }

  app.get('/bayar', (req, res) => tampil(res, ''));

  app.post('/bayar', async (req, res) => {
    try {
      const kelasId = Number(req.body.kelasId);
      const periode = String(req.body.periode || '');
      const kelas = await prisma.kelas.findUnique({ where: { id: kelasId || 0 } });
      if (!kelas || !/^\d{4}-(0[1-9]|1[0-2])$/.test(periode)) return tampil(res, 'Data tidak valid');

      const lunas = await prisma.transaksi.findFirst({ where: { kelasId, periode } });
      if (lunas) return tampil(res, 'Kelas ini sudah membayar untuk bulan tersebut');

      const lama = await prisma.pembayaran.findFirst({
        where: { kelasId, periode, status: 'menunggu', sessionId: { not: null },
                 dibuat: { gt: new Date(Date.now() - 25 * 60 * 1000) } },
      });
      if (lama) return res.redirect(lama.linkBayar);

      const orderId = 'INFOKAS-' + crypto.randomBytes(8).toString('hex');
      const jawaban = await fetch('https://api.xendit.co/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: kunci() },
        body: JSON.stringify({
          reference_id: orderId,
          session_type: 'PAY',
          mode: 'PAYMENT_LINK',
          amount: 10000,
          currency: 'IDR',
          country: 'ID',
          customer: {
            reference_id: 'cust-' + orderId,
            type: 'INDIVIDUAL',
            individual_detail: { given_names: kelas.kodeKelas },
          },
        }),
      });
      const hasil = await jawaban.json();
      if (!jawaban.ok) {
        console.log('Error Xendit:', hasil);
        return tampil(res, 'Gagal membuat tagihan. Cek CMD.');
      }

      await prisma.pembayaran.create({
        data: { orderId, kelasId, periode, linkBayar: hasil.payment_link_url, sessionId: hasil.payment_session_id },
      });
      res.redirect(hasil.payment_link_url);
    } catch (e) {
      console.log(e);
      tampil(res, 'Terjadi kesalahan. Cek CMD.');
    }
  });

  app.get('/cek-bayar', async (req, res) => {
    try {
      const daftar = await prisma.pembayaran.findMany({
        where: { status: 'menunggu', sessionId: { not: null } },
      });

      for (const b of daftar) {
        const jawaban = await fetch('https://api.xendit.co/sessions/' + b.sessionId, {
          headers: { Authorization: kunci() },
        });
        const hasil = await jawaban.json();
        console.log(b.orderId, hasil.status || hasil.error_code);
        if (hasil.status !== 'COMPLETED') continue;

        const sudah = await prisma.transaksi.findFirst({ where: { kelasId: b.kelasId, periode: b.periode } });
        if (!sudah) {
          await prisma.transaksi.create({
            data: {
              jenis: 'pemasukan', nominal: 10000, kelasId: b.kelasId, periode: b.periode,
              keterangan: 'Bayar online ' + b.periode,
            },
          });
        }
        await prisma.pembayaran.update({ where: { id: b.id }, data: { status: 'lunas' } });
      }
      res.redirect('/kelas');
    } catch (e) {
      console.log(e);
      res.status(500).send('Gagal cek pembayaran. Lihat CMD.');
    }
  });
};