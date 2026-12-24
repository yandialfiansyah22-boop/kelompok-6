require('dotenv').config();
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const app = express();
const prisma = new PrismaClient();

app.set('view engine', 'ejs');
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 60 * 60 * 1000 },
}));

function wajibBendahara(req, res, next) {
  if (req.session.role === 'bendahara') return next();
  res.redirect('/login');
}

app.get('/', async (req, res) => {
  const transaksi = await prisma.transaksi.findMany({
    where: { deletedAt: null },
    include: { kelas: true },
    orderBy: { id: 'desc' },
  });
  let saldo = 0;
  for (const t of transaksi) {
    if (t.jenis === 'pemasukan') saldo += t.nominal;
    else saldo -= t.nominal;
  }
  res.render('beranda', { saldo, transaksi, bendahara: req.session.role === 'bendahara' });
});

app.get('/login', (req, res) => res.render('login', { error: '' }));

app.post('/login', async (req, res) => {
  const username = String(req.body.username || '');
  const password = String(req.body.password || '');
  const user = await prisma.user.findUnique({ where: { username } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.render('login', { error: 'Username atau password salah' });
  }
  req.session.regenerate(() => {
    req.session.role = user.role;
    res.redirect('/');
  });
});

app.get('/logout', (req, res) => req.session.destroy(() => res.redirect('/')));

app.get('/tambah', wajibBendahara, (req, res) => res.render('tambah'));

app.post('/tambah', wajibBendahara, async (req, res) => {
  const keterangan = (req.body.keterangan || '').trim();
  const nominal = Number(req.body.nominal);
  if (!keterangan || !Number.isInteger(nominal) || nominal <= 0) {
    return res.status(400).send('Data tidak valid');
  }
  await prisma.transaksi.create({ data: { jenis: 'pengeluaran', keterangan, nominal } });
  res.redirect('/');
});

async function tampilSetoran(res, error) {
  const daftarKelas = await prisma.kelas.findMany({ orderBy: { id: 'asc' } });
  res.render('setoran', { daftarKelas, error });
}

app.get('/setoran', wajibBendahara, (req, res) => tampilSetoran(res, ''));

app.post('/setoran', wajibBendahara, async (req, res) => {
  const kelasId = Number(req.body.kelasId);
  const periode = String(req.body.periode || '');
  if (!Number.isInteger(kelasId) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(periode)) {
    return tampilSetoran(res, 'Data tidak valid');
  }
  try {
    await prisma.transaksi.create({
      data: { jenis: 'pemasukan', nominal: 10000, keterangan: 'Setoran kas ' + periode, kelasId, periode },
    });
    res.redirect('/');
  } catch (e) {
    if (e.code === 'P2002') return tampilSetoran(res, 'Kelas ini sudah membayar untuk bulan tersebut');
    throw e;
  }
});

app.post('/hapus/:id', wajibBendahara, async (req, res) => {
  // periode dikosongkan supaya bulan itu bisa diinput ulang
  await prisma.transaksi.updateMany({
    where: { id: Number(req.params.id) || 0, deletedAt: null },
    data: { deletedAt: new Date(), periode: null },
  });
  res.redirect('/');
});

app.get('/kelas', async (req, res) => {
  const tahun = 2026;
  const namaBulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const daftarKelas = await prisma.kelas.findMany({
    include: { transaksi: true },
    orderBy: { id: 'asc' },
  });
  res.render('kelas', { tahun, namaBulan, daftarKelas });
});

app.listen(3000, () => console.log('Server jalan di http://localhost:3000'));