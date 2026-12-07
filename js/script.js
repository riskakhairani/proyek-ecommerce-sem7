(function () {
  'use strict';

  var root = document.documentElement;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (id) { return document.getElementById(id); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  /* =========================================================
     DATA (DEMO) — disimpan di localStorage browser.
     Untuk produksi, ganti semua bagian ini dengan API server.
     ========================================================= */
  var KEY_USERS = 'kdmp_users';
  var KEY_SESSION = 'kdmp_session';

  var store = {
    users: function () { try { return JSON.parse(localStorage.getItem(KEY_USERS)) || []; } catch (e) { return []; } },
    saveUsers: function (u) { try { localStorage.setItem(KEY_USERS, JSON.stringify(u)); } catch (e) {} },
    // Sesi login disimpan 8 jam (demo). Produksi: pakai cookie/token dari server.
    session: function () {
      try {
        var r = JSON.parse(localStorage.getItem(KEY_SESSION));
        if (!r || !r.exp || r.exp < Date.now()) { localStorage.removeItem(KEY_SESSION); return null; }
        return r.d;
      } catch (e) { return null; }
    },
    setSession: function (d) { try { localStorage.setItem(KEY_SESSION, JSON.stringify({ d: d, exp: Date.now() + 8 * 3600 * 1000 })); } catch (e) {} },
    clearSession: function () { try { localStorage.removeItem(KEY_SESSION); } catch (e) {} }
  };

  // Hash hanya untuk demo (bukan pengganti hashing di server).
  function hash(text) {
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode('kdmp::' + text)).then(function (buf) {
        return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      });
    }
    return Promise.resolve('plain::' + text);
  }

  // Akun dummy untuk uji coba
  var DUMMY = {
    nama: 'Riska Khairani Nasution',
    telepon: '085172329597',
    alamat: 'Jl. Suka Baru, Medan Baru, Medan, Sumatera Utara',
    email: 'riskakhairaninasution@gmail.com',
    password: 'riska12345'
  };
  var seedReady = (async function () {
    try {
      var us = store.users();
      if (!us.some(function (u) { return u.email === DUMMY.email; })) {
        us.push({ nama: DUMMY.nama, telepon: DUMMY.telepon, alamat: DUMMY.alamat, email: DUMMY.email, hash: await hash(DUMMY.password) });
        store.saveUsers(us);
      }
    } catch (e) {}
  })();

  /* =========================================================
     TIRAI TRANSISI ANTAR HALAMAN
     ========================================================= */
  var wipe = document.querySelector('.wipe');
  var layers = wipe ? Array.prototype.slice.call(wipe.querySelectorAll('i')) : [];
  var EASE = 'cubic-bezier(.77,0,.18,1)';

  function reveal() {
    var dir = null;
    try { dir = sessionStorage.getItem('wipeDir'); sessionStorage.removeItem('wipeDir'); } catch (e) {}
    if (!wipe || reduce || !root.classList.contains('is-wiping')) { root.classList.add('wipe-done'); return; }
    var to = dir === 'ltr' ? '101%' : '-101%';
    layers.forEach(function (l, i) { l.style.transition = 'transform .55s ' + EASE + ' ' + (i === 1 ? 0 : 0.08) + 's'; });
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { layers.forEach(function (l) { l.style.transform = 'translateX(' + to + ')'; }); });
    });
    setTimeout(function () {
      root.classList.add('wipe-done');
      layers.forEach(function (l) { l.style.transition = 'none'; l.style.transform = ''; });
    }, 760);
  }

  function go(url, dir) {
    if (!wipe || reduce) { location.href = url; return; }
    try { sessionStorage.setItem('wipeDir', dir); } catch (e) {}
    var from = dir === 'ltr' ? '-101%' : '101%';
    wipe.style.visibility = 'visible';
    wipe.style.pointerEvents = 'all';
    layers.forEach(function (l) { l.style.transition = 'none'; l.style.transform = 'translateX(' + from + ')'; });
    void wipe.offsetWidth;
    layers.forEach(function (l, i) {
      l.style.transition = 'transform .55s ' + EASE + ' ' + (i === 0 ? 0 : 0.08) + 's';
      l.style.transform = 'translateX(0)';
    });
    setTimeout(function () { location.href = url; }, 700);
  }

  reveal();

  // Kembali lewat tombol Back/bfcache: pastikan tirai tidak menutup halaman
  window.addEventListener('pageshow', function (e) {
    document.querySelectorAll('.popup-overlay').forEach(function (o) { o.remove(); });
    document.body.style.overflow = '';
    if (e.persisted && wipe) {
      root.classList.add('wipe-done');
      wipe.style.visibility = ''; wipe.style.pointerEvents = '';
      layers.forEach(function (l) { l.style.transition = 'none'; l.style.transform = ''; });
    }
  });

  var HALAMAN = ['beranda', 'produk', 'kategori', 'pembelian'];
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-wipe]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    var dir = a.getAttribute('data-wipe');
    if (dir === 'auto') {
      var cur = HALAMAN.indexOf(document.body.getAttribute('data-page'));
      var tgt = HALAMAN.indexOf(a.getAttribute('data-page'));
      if (tgt === cur && a.getAttribute('href').indexOf('?') < 0) { if (window.kdmpHalamanSama) window.kdmpHalamanSama(); else window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); return; }
      dir = tgt >= cur ? 'rtl' : 'ltr';
    }
    go(a.href, dir);
  });

  // Urutan animasi masuk (stagger)
  ['.anim', '.anim2'].forEach(function (sel) {
    document.querySelectorAll(sel).forEach(function (el, i) { el.style.setProperty('--i', i); });
  });

  /* =========================================================
     TOAST
     ========================================================= */
  var ICON_ERR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12.5"/><circle cx="12" cy="16" r=".6" fill="currentColor"/></svg>';
  var ICON_OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 12.5l2.8 2.8L16.5 9.5"/></svg>';

  function toast(msg, type) {
    var box = document.querySelector('.toasts');
    if (!box) {
      box = document.createElement('div');
      box.className = 'toasts';
      box.setAttribute('aria-live', 'polite');
      document.body.appendChild(box);
    }
    var t = document.createElement('div');
    t.className = 'toast-k ' + (type === 'sukses' ? 'sukses' : 'error');
    t.innerHTML = (type === 'sukses' ? ICON_OK : ICON_ERR) + '<span></span>';
    t.lastChild.textContent = msg;
    box.appendChild(t);
    requestAnimationFrame(function () { requestAnimationFrame(function () { t.classList.add('show'); }); });
    setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.remove(); }, 400); }, 3800);
  }

  /* =========================================================
     POPUP (login berhasil / pesanan berhasil)
     ========================================================= */
  function showPopup(o) {
    return new Promise(function (resolve) {
      var ov = document.createElement('div');
      ov.className = 'popup-overlay';
      ov.setAttribute('role', 'alertdialog');
      ov.setAttribute('aria-modal', 'true');
      ov.innerHTML =
        '<div class="popup-card">' +
          '<div class="popup-konfeti"></div>' +
          '<div class="popup-ikon"><svg viewBox="0 0 52 52" aria-hidden="true"><circle class="lingkar" cx="26" cy="26" r="25"/><path class="centang" d="M15 27l8 8 15-17"/></svg></div>' +
          '<h2 class="popup-judul"></h2><p class="popup-teks"></p><p class="popup-sapa"></p>' +
          '<div class="popup-bar"><i></i></div>' +
        '</div>';
      ov.querySelector('.popup-judul').textContent = o.judul;
      ov.querySelector('.popup-teks').textContent = o.teks;
      ov.querySelector('.popup-sapa').textContent = o.sapa || '';
      ov.querySelector('.popup-bar i').style.animationDuration = o.durasi + 'ms';

      var warna = ['#A20021', '#2D2D2A', '#C9A45C', '#d1233f', '#ffffff'];
      var kon = ov.querySelector('.popup-konfeti');
      for (var i = 0; i < 18; i++) {
        var c = document.createElement('i');
        var a = (Math.PI * 2 * i) / 18 + Math.random() * .4;
        var d = 80 + Math.random() * 80;
        c.style.setProperty('--dx', Math.cos(a) * d + 'px');
        c.style.setProperty('--dy', Math.sin(a) * d + 'px');
        c.style.setProperty('--r', (Math.random() * 540 - 270) + 'deg');
        c.style.background = warna[i % warna.length];
        if (i % 3 === 0) c.style.borderRadius = '50%';
        kon.appendChild(c);
      }

      document.body.appendChild(ov);
      document.body.style.overflow = 'hidden';
      requestAnimationFrame(function () { requestAnimationFrame(function () { ov.classList.add('tampil'); }); });

      setTimeout(function () {
        if (o.tetap) { resolve(); return; }   // popup tetap tampil sampai pindah halaman
        ov.classList.remove('tampil');
        setTimeout(function () { ov.remove(); document.body.style.overflow = ''; resolve(); }, 320);
      }, o.durasi);
    });
  }

  /* =========================================================
     Helper form
     ========================================================= */
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function setError(input, msg) {
    input.classList.add('is-invalid');
    var fb = input.parentElement.querySelector('.invalid-feedback');
    if (fb && msg) fb.textContent = msg;
  }
  function clearError(input) { input.classList.remove('is-invalid'); }

  function failUI(inputs) {
    var bad = inputs.filter(function (i) { return i.classList.contains('is-invalid'); });
    bad.forEach(function (i) {
      i.classList.remove('shake'); void i.offsetWidth; i.classList.add('shake');
      setTimeout(function () { i.classList.remove('shake'); }, 450);
    });
    if (bad[0]) bad[0].focus();
  }

  function liveClear(inputs) {
    inputs.forEach(function (i) { i.addEventListener('input', function () { clearError(i); }); });
  }

  function setLoading(btn, on, text) {
    if (on) {
      btn.dataset.label = btn.textContent;
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner-border" role="status" aria-hidden="true"></span>' + (text || 'Memproses…');
    } else {
      btn.disabled = false;
      btn.textContent = btn.dataset.label || btn.textContent;
    }
  }

  // Ikon mata
  document.querySelectorAll('.pw-toggle').forEach(function (btn) {
    var wrap = btn.closest('.pw-wrap');
    var input = wrap.querySelector('input');
    btn.addEventListener('mousedown', function (e) { e.preventDefault(); }); // fokus input tidak hilang
    btn.addEventListener('click', function () {
      var tampil = input.type === 'password';
      input.type = tampil ? 'text' : 'password';
      wrap.classList.toggle('show', tampil);
      btn.setAttribute('aria-pressed', String(tampil));
      btn.setAttribute('aria-label', tampil ? 'Sembunyikan password' : 'Tampilkan password');
      input.focus();
    });
  });

  /* =========================================================
     LOGIN
     ========================================================= */
  var loginForm = $('loginForm');
  if (loginForm) {
    var lEmail = $('email'), lPass = $('password');
    var lBtn = loginForm.querySelector('button[type="submit"]');
    var gagal = 0, kunciSampai = 0;
    liveClear([lEmail, lPass]);

    try {
      var pre = sessionStorage.getItem('prefillEmail');
      if (pre) { lEmail.value = pre; sessionStorage.removeItem('prefillEmail'); }
    } catch (e) {}

    loginForm.addEventListener('submit', async function (e) {
      e.preventDefault();

      var sisa = Math.ceil((kunciSampai - Date.now()) / 1000);
      if (sisa > 0) { toast('Terlalu banyak percobaan. Coba lagi dalam ' + sisa + ' detik.'); return; }

      var em = lEmail.value.trim().toLowerCase(), pw = lPass.value;
      clearError(lEmail); clearError(lPass);

      if (!em) setError(lEmail, 'Email wajib diisi.');
      else if (!EMAIL_RE.test(em)) setError(lEmail, 'Format email tidak valid.');

      if (!pw) setError(lPass, 'Password wajib diisi.');
      else if (pw.length < 6) setError(lPass, 'Password minimal 6 karakter.');

      if (loginForm.querySelector('.is-invalid')) { failUI([lEmail, lPass]); return; }

      setLoading(lBtn, true, 'Memeriksa…');
      await seedReady;
      await sleep(700);

      var user = store.users().find(function (u) { return u.email === em; });
      if (!user) {
        setLoading(lBtn, false);
        setError(lEmail, 'Email belum terdaftar.');
        failUI([lEmail, lPass]);
        toast('Akun dengan email ini belum terdaftar. Silakan daftar dulu.');
        return;
      }

      var h = await hash(pw);
      if (h !== user.hash) {
        gagal++;
        setLoading(lBtn, false);
        setError(lPass, 'Password salah.');
        failUI([lEmail, lPass]);
        if (gagal >= 5) {
          kunciSampai = Date.now() + 30000; gagal = 0;
          toast('Terlalu banyak percobaan salah. Coba lagi dalam 30 detik.');
        } else {
          toast('Password salah. Silakan periksa kembali.');
        }
        return;
      }

      gagal = 0;
      store.setSession({ nama: user.nama, email: user.email, telepon: user.telepon, alamat: user.alamat });
      lBtn.innerHTML = '<span class="spinner-border" role="status" aria-hidden="true"></span>Berhasil…';
      await showPopup({
        judul: 'Login berhasil',
        teks: 'Mengalihkan ke halaman Beranda!',
        sapa: 'Selamat datang, ' + user.nama.split(' ')[0] + '!',
        durasi: 2600,
        tetap: true
      });
      go('beranda.html', 'rtl');
    });
  }

  /* =========================================================
     DAFTAR
     ========================================================= */
  var daftarForm = $('daftarForm');
  if (daftarForm) {
    var f = { nama: $('nama'), telepon: $('telepon'), alamat: $('alamat'), email: $('email'), password: $('password') };
    var dBtn = daftarForm.querySelector('button[type="submit"]');
    var all = Object.keys(f).map(function (k) { return f[k]; });
    liveClear(all);

    daftarForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      all.forEach(clearError);

      var nama = f.nama.value.trim().replace(/\s+/g, ' ');
      var tel = f.telepon.value.replace(/[\s-]/g, '');
      var alamat = f.alamat.value.trim();
      var em = f.email.value.trim().toLowerCase();
      var pw = f.password.value;

      if (!nama) setError(f.nama, 'Nama lengkap wajib diisi.');
      else if (!/^[\p{L}][\p{L}\s.'-]{2,}$/u.test(nama)) setError(f.nama, 'Nama minimal 3 huruf, tanpa angka.');

      if (!tel) setError(f.telepon, 'Nomor telepon wajib diisi.');
      else if (!/^(\+62|62|0)8\d{8,12}$/.test(tel)) setError(f.telepon, 'Contoh: 081234567890');

      if (!alamat) setError(f.alamat, 'Alamat wajib diisi.');
      else if (alamat.length < 5) setError(f.alamat, 'Alamat terlalu pendek.');

      if (!em) setError(f.email, 'Email wajib diisi.');
      else if (!EMAIL_RE.test(em)) setError(f.email, 'Format email tidak valid.');

      if (!pw) setError(f.password, 'Password wajib diisi.');
      else if (pw.length < 6) setError(f.password, 'Password minimal 6 karakter.');
      else if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) setError(f.password, 'Gunakan kombinasi huruf dan angka.');

      if (daftarForm.querySelector('.is-invalid')) { failUI(all); return; }

      setLoading(dBtn, true, 'Mendaftarkan…');
      await sleep(800);

      var users = store.users();
      if (users.some(function (u) { return u.email === em; })) {
        setLoading(dBtn, false);
        setError(f.email, 'Email sudah terdaftar.');
        failUI(all);
        toast('Email ini sudah terdaftar. Silakan masuk.');
        return;
      }

      users.push({ nama: nama, telepon: tel, alamat: alamat, email: em, hash: await hash(pw) });
      store.saveUsers(users);

      try { sessionStorage.setItem('prefillEmail', em); } catch (err) {}
      toast('Pendaftaran berhasil! Silakan masuk.', 'sukses');
      await sleep(900);
      go('index.html', 'rtl');
    });
  }

  /* =========================================================
     LUPA PASSWORD
     ========================================================= */
  var lupaForm = $('lupaForm');
  if (lupaForm) {
    var emailIn = $('lupaEmail');
    var lupaBtn = lupaForm.querySelector('button[type="submit"]');
    var viewForm = $('viewForm'), viewSukses = $('viewSukses');
    var btnUlang = $('btnUlang'), timer = null;
    liveClear([emailIn]);

    function maskEmail(em) {
      var p = em.split('@');
      return p[0].charAt(0) + '***@' + p[1];
    }

    function mulaiHitung() {
      var n = 30;
      clearInterval(timer);
      btnUlang.disabled = true;
      btnUlang.textContent = 'Kirim ulang (' + n + ')';
      timer = setInterval(function () {
        n--;
        if (n <= 0) { clearInterval(timer); btnUlang.disabled = false; btnUlang.textContent = 'Kirim ulang'; }
        else btnUlang.textContent = 'Kirim ulang (' + n + ')';
      }, 1000);
    }

    lupaForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      clearError(emailIn);
      var em = emailIn.value.trim().toLowerCase();

      if (!em) setError(emailIn, 'Email wajib diisi.');
      else if (!EMAIL_RE.test(em)) setError(emailIn, 'Format email tidak valid.');
      if (emailIn.classList.contains('is-invalid')) { failUI([emailIn]); return; }

      setLoading(lupaBtn, true, 'Mengirim…');
      await sleep(1000);
      // TODO: panggil API server untuk mengirim email reset.
      // Pesan sukses sengaja dibuat sama baik email terdaftar atau tidak (mencegah penebakan akun).
      setLoading(lupaBtn, false);

      $('emailMasked').textContent = maskEmail(em);
      viewForm.hidden = true;
      viewSukses.hidden = false;
      mulaiHitung();
    });

    btnUlang.addEventListener('click', async function () {
      btnUlang.disabled = true;
      await sleep(600);
      toast('Tautan reset dikirim ulang.', 'sukses');
      mulaiHitung();
    });
    $('btnGanti').addEventListener('click', function () {
      clearInterval(timer);
      viewSukses.hidden = true;
      viewForm.hidden = false;
      emailIn.focus();
      emailIn.select();
    });
    $('btnKembali').addEventListener('click', function () { go('index.html', 'ltr'); });
  }

  /* =========================================================
     HALAMAN APLIKASI: Beranda / Produk / Kategori / Pembelian
     ========================================================= */
  var KATEGORI = [
    { id: 'pokok', nama: 'Kebutuhan Pokok', img: 'assets/img/kategori-kebutuhan-pokok.jpg' },
    { id: 'pertanian', nama: 'Pertanian', img: 'assets/img/kategori-pertanian.jpg' },
    { id: 'kesehatan', nama: 'Kesehatan', img: 'assets/img/kategori-kesehatan.jpg' },
    { id: 'kerajinan', nama: 'Kerajinan & UMKM', img: 'assets/img/kategori-kerajinan-umkm.jpg' }
  ];
  var PRODUK = [
    { id: 'beras', nama: 'Beras Premium Sedap Wangi', harga: 518000, kat: 'pokok', img: 'assets/img/produk-beras-sedap-wangi.jpg' },
    { id: 'telur', nama: 'Telur Ayam Per Papan', harga: 68000, kat: 'pokok', img: 'assets/img/produk-telur-ayam.jpg' },
    { id: 'urea', nama: 'Pupuk Urea Subsidi', harga: 90000, kat: 'pertanian', img: 'assets/img/produk-pupuk-urea.jpg' },
    { id: 'jabon', nama: 'Bibit Pohon Jabon', harga: 18000, kat: 'pertanian', img: 'assets/img/produk-bibit-jabon.jpg' },
    { id: 'paracetamol', nama: 'Paracetamol 500 mg Kaplet', harga: 60000, kat: 'kesehatan', img: 'assets/img/produk-paracetamol.jpg' },
    { id: 'piring', nama: 'Piring Rotan Anyaman Per Lusin', harga: 39000, kat: 'kerajinan', img: 'assets/img/produk-piring-rotan.jpg', variasi: ['Natural', 'Coklat'] }
  ];
  var ONGKIR = 4000;
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

  var SV = 'viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  var IKON = {
    pokok: '<svg ' + SV + '><path d="M6 26h36c0 9-7 15-16 15h-4C13 41 6 35 6 26z"/><path d="M11 26c0-8 5-13 13-13s13 5 13 13"/><path d="M19 19h.1M25 16h.1M30 20h.1M22 23h.1M28 24h.1"/></svg>',
    pertanian: '<svg ' + SV + '><path d="M12 28h24l-3 14H15z"/><path d="M24 28V18"/><path d="M24 20c0-6-4-9-10-9 0 6 4 9 10 9zM24 20c0-6 4-9 10-9 0 6-4 9-10 9z"/></svg>',
    kesehatan: '<svg ' + SV + '><path d="M6 24h36c0 9-7 17-18 17S6 33 6 24z"/><path d="M28 23l8-14 4 2-6 13"/><path d="M22 28v8M18 32h8"/></svg>',
    kerajinan: '<svg ' + SV + '><path d="M5 19h38l-4 22H9z"/><path d="M16 19v22M24 19v22M32 19v22M7 30h34"/><path d="M14 19l8-12M34 19l-8-12"/></svg>',
    semua: '<svg ' + SV + '><rect x="6" y="6" width="15" height="15" rx="2"/><rect x="27" y="6" width="15" height="15" rx="2"/><rect x="6" y="27" width="15" height="15" rx="2"/><rect x="27" y="27" width="15" height="15" rx="2"/></svg>'
  };
  var TRI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 6.5h17L12 20z"/></svg>';
  var KERANJANG = IKON.kerajinan;

  function rp(n) { return 'Rp. ' + Number(n).toLocaleString('id-ID'); }
  function fmtTelp(t) { return String(t).replace(/^(\d{4})(\d{4})(\d+)$/, '$1 $2 $3'); }
  function esc(t) { var d = document.createElement('div'); d.textContent = t; return d.innerHTML; }
  function katNama(id) { var k = KATEGORI.find(function (x) { return x.id === id; }); return k ? k.nama : ''; }
  function produk(id) { return PRODUK.find(function (p) { return p.id === id; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function tglTeks(iso) { var d = new Date(iso); return d.getDate() + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear(); }
  function jamTeks(iso) { var d = new Date(iso); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }

  /* ---------- Modal umum ---------- */
  function bukaModal(html, kelas, onOpen) {
    var ov = document.createElement('div');
    ov.className = 'modal-k';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="md-card ' + (kelas || '') + '"><button type="button" class="md-tutup" aria-label="Tutup">✕</button>' + html + '</div>';
    document.body.appendChild(ov);
    document.body.style.overflow = 'hidden';
    var selesai = false;
    function onKey(e) { if (e.key === 'Escape') tutup(); }
    function tutup() {
      if (selesai) return; selesai = true;
      ov.classList.remove('tampil');
      document.removeEventListener('keydown', onKey);
      setTimeout(function () { ov.remove(); document.body.style.overflow = ''; }, 280);
    }
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.closest('.md-tutup')) tutup(); });
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(function () { requestAnimationFrame(function () { ov.classList.add('tampil'); }); });
    if (onOpen) onOpen(ov.querySelector('.md-card'), tutup);
    return tutup;
  }

  /* ---------- Dropdown (Semua ▽) ---------- */
  function buatDropdown(el, awal, onChange) {
    var opsi = el.getAttribute('data-opsi').split('|');
    var cur = awal || opsi[0];
    el.innerHTML = '<button type="button" class="dd-btn" aria-haspopup="listbox" aria-expanded="false"><span></span>' + TRI + '</button><ul class="dd-list" role="listbox" hidden></ul>';
    var btn = el.querySelector('.dd-btn'), ul = el.querySelector('.dd-list');
    function render() {
      btn.firstChild.textContent = cur;
      ul.innerHTML = opsi.filter(function (o) { return o !== cur; }).map(function (o) { return '<li role="option" tabindex="0" data-v="' + esc(o) + '">' + esc(o) + '</li>'; }).join('');
    }
    function buka(b) { ul.hidden = !b; btn.setAttribute('aria-expanded', String(b)); el.classList.toggle('buka', b); }
    function pilih(li) { cur = li.getAttribute('data-v'); render(); buka(false); onChange(cur); }
    btn.addEventListener('click', function (e) { e.stopPropagation(); buka(ul.hidden); });
    ul.addEventListener('click', function (e) { var li = e.target.closest('li'); if (li) pilih(li); });
    ul.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { var li = e.target.closest('li'); if (li) { e.preventDefault(); pilih(li); } } });
    document.addEventListener('click', function () { buka(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') buka(false); });
    render();
    return { get: function () { return cur; }, set: function (v) { cur = v; render(); } };
  }

  if ($('beranda')) {
    (function initApp() {
      var sesi = store.session();
      if (!sesi) { location.replace('index.html'); return; }
      var halaman = document.body.getAttribute('data-page');

      /* ================= Data akun & header ================= */
      var pop = $('akunPop'), btnProfil = $('btnProfil');
      var btnEdit = $('btnEdit'), btnLogout = $('btnLogout');
      var editing = false;

      function isiAkun() {
        $('namaDepan').textContent = sesi.nama.split(' ')[0];
        $('vNama').textContent = sesi.nama;
        $('vTelepon').textContent = fmtTelp(sesi.telepon);
        $('vAlamat').textContent = sesi.alamat;
        $('vEmail').textContent = sesi.email;
        ['Nama', 'Telepon', 'Alamat'].forEach(function (k) { $('v' + k).classList.add('ubah'); });
      }
      isiAkun();

      function bukaPop(b) {
        pop.hidden = !b;
        btnProfil.setAttribute('aria-expanded', String(b));
        if (!b && editing) batalEdit();
      }
      btnProfil.addEventListener('click', function (e) { e.stopPropagation(); bukaPop(pop.hidden); });
      document.addEventListener('click', function (e) { if (!pop.hidden && !pop.contains(e.target) && !btnProfil.contains(e.target)) bukaPop(false); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) { bukaPop(false); btnProfil.focus(); } });

      function mulaiEdit() {
        editing = true;
        pop.classList.add('editing');
        $('eNama').value = sesi.nama;
        $('eTelepon').value = fmtTelp(sesi.telepon);
        $('eAlamat').value = sesi.alamat;
        ['Nama', 'Telepon', 'Alamat'].forEach(function (k) { $('e' + k).classList.remove('is-invalid'); $('err' + k).classList.remove('ada'); });
        btnEdit.textContent = 'Simpan';
        btnLogout.textContent = 'Batal';
        btnLogout.classList.add('abu');
        $('eNama').focus();
      }
      function batalEdit() {
        editing = false;
        pop.classList.remove('editing');
        btnEdit.textContent = 'Edit';
        btnLogout.textContent = 'Logout';
        btnLogout.classList.remove('abu');
      }
      function galat(k, msg) { $('e' + k).classList.add('is-invalid'); var er = $('err' + k); er.textContent = msg; er.classList.add('ada'); }

      function simpanEdit() {
        var nama = $('eNama').value.trim().replace(/\s+/g, ' ');
        var tel = $('eTelepon').value.replace(/[\s-]/g, '');
        var alamat = $('eAlamat').value.trim();
        ['Nama', 'Telepon', 'Alamat'].forEach(function (k) { $('e' + k).classList.remove('is-invalid'); $('err' + k).classList.remove('ada'); });
        var ok = true;
        if (!/^[\p{L}][\p{L}\s.'-]{2,}$/u.test(nama)) { galat('Nama', 'Nama minimal 3 huruf, tanpa angka.'); ok = false; }
        if (!/^(\+62|62|0)8\d{8,12}$/.test(tel)) { galat('Telepon', 'Contoh: 081234567890'); ok = false; }
        if (alamat.length < 5) { galat('Alamat', 'Alamat terlalu pendek.'); ok = false; }
        if (!ok) return;

        var users = store.users();
        var u = users.find(function (x) { return x.email === sesi.email; });
        if (u) { u.nama = nama; u.telepon = tel; u.alamat = alamat; store.saveUsers(users); }
        sesi.nama = nama; sesi.telepon = tel; sesi.alamat = alamat;
        store.setSession(sesi);
        isiAkun();
        batalEdit();
        if (typeof renderCheckout === 'function') renderCheckout();
        toast('Data akun berhasil diperbarui.', 'sukses');
      }

      btnEdit.addEventListener('click', function () { if (editing) simpanEdit(); else mulaiEdit(); });
      btnLogout.addEventListener('click', function () {
        if (editing) { batalEdit(); return; }
        store.clearSession();
        toast('Anda telah keluar.', 'sukses');
        bukaPop(false);
        setTimeout(function () { go('index.html', 'ltr'); }, 500);
      });

      /* ================= Menu menempel ================= */
      var menu = $('menu');
      function nempel() { menu.classList.toggle('nempel', window.scrollY > menu.offsetTop - 2); }
      window.addEventListener('scroll', nempel, { passive: true });
      nempel();

      /* ================= Keranjang ================= */
      var KEY_CART = 'kdmp_cart2_' + sesi.email;
      var cart = [];
      try { cart = JSON.parse(localStorage.getItem(KEY_CART)) || []; } catch (e) { cart = []; }
      function simpanCart() { try { localStorage.setItem(KEY_CART, JSON.stringify(cart)); } catch (e) {} }
      function cartValid() { return cart.filter(function (l) { return l.q > 0 && produk(l.id); }); }
      function updateBadge(anim) {
        var n = cartValid().reduce(function (a, l) { return a + l.q; }, 0);
        var bd = $('badgeKeranjang');
        bd.hidden = n === 0; bd.textContent = n;
        if (anim) { bd.classList.remove('pop'); void bd.offsetWidth; bd.classList.add('pop'); }
      }
      function tambahCart(id, v, q) {
        var l = cart.find(function (x) { return x.id === id && x.v === v; });
        if (l) l.q += q; else cart.push({ id: id, v: v, q: q });
        simpanCart(); updateBadge(true);
      }
      updateBadge(false);

      /* ================= Kartu produk + detail ================= */
      function kartu(p, i) {
        return '<article class="prod-card" tabindex="0" role="button" data-id="' + p.id + '" style="animation-delay:' + (i * 50) + 'ms" aria-label="' + esc(p.nama) + ', ' + rp(p.harga) + '">' +
          '<span class="prod-ikon" title="' + esc(katNama(p.kat)) + '">' + IKON[p.kat] + '</span>' +
          '<div class="prod-img"><img src="' + p.img + '" alt="' + esc(p.nama) + '" loading="lazy"></div>' +
          '<h3 class="prod-nama">' + esc(p.nama) + '</h3>' +
          '<div class="prod-baris"><span class="prod-harga">' + rp(p.harga) + '</span></div></article>';
      }

      function keDetail(id) { go('produk.html?p=' + id, 'rtl'); }
      function pasangKartu(grid, buka) {
        grid.addEventListener('click', function (e) { var c = e.target.closest('.prod-card'); if (c) buka(c.getAttribute('data-id')); });
        grid.addEventListener('keydown', function (e) {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          var c = e.target.closest('.prod-card'); if (c) { e.preventDefault(); buka(c.getAttribute('data-id')); }
        });
      }

      function filterList(st) {
        var list = PRODUK.filter(function (p) { return p.id !== st.kecuali && (!st.kat || p.kat === st.kat) && (!st.q || p.nama.toLowerCase().indexOf(st.q) > -1); });
        if (st.urut === 'Harga Terendah') list.sort(function (a, b) { return a.harga - b.harga; });
        else if (st.urut === 'Harga Tertinggi') list.sort(function (a, b) { return b.harga - a.harga; });
        return list;
      }
      function renderGrid(grid, st) {
        var list = filterList(st);
        grid.innerHTML = list.length ? list.map(kartu).join('') : '<div class="kosong-prod">Produk tidak ditemukan.</div>';
      }

      /* ================= BERANDA ================= */
      if (halaman === 'beranda') {
        $('katGrid').innerHTML = KATEGORI.map(function (k) {
          return '<a class="kat-card" href="kategori.html?k=' + k.id + '" data-wipe="auto" data-page="kategori"><span class="kat-img"><img src="' + k.img + '" alt="' + esc(k.nama) + '" loading="lazy"></span><span class="kat-label">' + esc(k.nama) + '</span></a>';
        }).join('');
        var g = $('prodGrid');
        renderGrid(g, {});
        pasangKartu(g, keDetail);
      }

      /* ================= PRODUK ================= */
      if (halaman === 'produk') {
        var stP = { q: '', urut: 'Semua', kat: null, kecuali: null };
        var gP = $('prodGrid'), wrapD = $('detailWrap'), panel = $('detailPanel');
        var JUDUL_AWAL = document.title;

        function listHtml(blok) {
          return blok.map(function (b) {
            var tipe = b[0], isi = b[1];
            if (tipe === 'h') return '<h3 class="dsk-judul">' + esc(isi) + '</h3>';
            if (tipe === 'p') return '<p>' + esc(isi) + '</p>';
            if (tipe === 't') return '<h4 class="dsk-sub">' + esc(isi) + '</h4>';
            return '<' + tipe + '>' + isi.map(function (t) {
              var i = t.indexOf(': ');
              if (tipe === 'ul' && i > 0 && i < 48) return '<li><b>' + esc(t.slice(0, i + 1)) + '</b> ' + esc(t.slice(i + 2)) + '</li>';
              return '<li>' + esc(t) + '</li>';
            }).join('') + '</' + tipe + '>';
          }).join('');
        }

        function renderDetail(id) {
          var p = produk(id), v = p.variasi ? p.variasi[0] : '-';
          var desk = (window.KDMP_DESK && window.KDMP_DESK[id]) || [['p', 'Deskripsi produk belum tersedia.']];
          var chips = p.variasi ? '<div class="dt-variasi"><span class="dt-lbl">Variasi</span><div class="chips">' + p.variasi.map(function (x, i) {
            return '<button type="button" class="chip' + (i === 0 ? ' aktif' : '') + '" data-v="' + esc(x) + '">' + esc(x) + '</button>';
          }).join('') + '</div></div>' : '';
          panel.innerHTML =
            '<div class="dt-foto"><img src="' + p.img + '" alt="' + esc(p.nama) + '"></div>' +
            '<div class="dt-kepala"><h1 class="dt-nama">' + esc(p.nama) + '</h1><span class="dt-ikon" title="' + esc(katNama(p.kat)) + '">' + IKON[p.kat] + '</span></div>' +
            '<div class="dt-harga">' + rp(p.harga) + '</div>' + chips +
            '<button type="button" class="dt-beli" id="btnBeli">Beli Disini</button>' +
            '<div class="dt-deskripsi">' + listHtml(desk) + '</div>';
          panel.onclick = function (e) {
            var c = e.target.closest('.chip');
            if (c) { v = c.getAttribute('data-v'); panel.querySelectorAll('.chip').forEach(function (x) { x.classList.toggle('aktif', x === c); }); return; }
            var beli = e.target.closest('#btnBeli');
            if (beli) {
              tambahCart(id, v, 1);
              toast('Produk berhasil ditambahkan ke Checkout. Silakan cek menu Pembelian!', 'sukses');
              if (!beli.dataset.teks) beli.dataset.teks = beli.textContent;
              beli.textContent = '✓ Ditambahkan';
              beli.classList.add('ok');
              clearTimeout(beli._t);
              beli._t = setTimeout(function () { beli.textContent = beli.dataset.teks; beli.classList.remove('ok'); }, 1400);
            }
          };
          document.title = p.nama + ' - Koperasi Desa Merah Putih';
        }

        function keAtas() {
          var t = document.querySelector('.toolbar').getBoundingClientRect().top + window.scrollY - (menu.offsetHeight + 24);
          window.scrollTo({ top: Math.max(0, t), behavior: reduce ? 'auto' : 'smooth' });
        }
        function bukaDetail(id, dorong) {
          stP.kecuali = id;
          wrapD.classList.add('ada'); panel.hidden = false;
          renderDetail(id); renderGrid(gP, stP);
          if (dorong) { try { history.pushState({ p: id }, '', '?p=' + id); } catch (e) {} }
          keAtas();
        }
        function keluarDetail(dorong) {
          stP.kecuali = null;
          wrapD.classList.remove('ada'); panel.hidden = true; panel.innerHTML = '';
          document.title = JUDUL_AWAL;
          renderGrid(gP, stP);
          if (dorong) { try { history.pushState(null, '', location.pathname); } catch (e) {} }
        }
        window.kdmpHalamanSama = function () {
          if (stP.kecuali) keluarDetail(true); else window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
        };
        window.addEventListener('popstate', function () {
          var id = new URLSearchParams(location.search).get('p');
          if (id && produk(id)) bukaDetail(id, false); else keluarDetail(false);
        });

        buatDropdown($('ddUrut'), 'Semua', function (v) { stP.urut = v; renderGrid(gP, stP); });
        $('cari').addEventListener('input', function () { stP.q = this.value.trim().toLowerCase(); renderGrid(gP, stP); });
        pasangKartu(gP, function (id) { bukaDetail(id, true); });

        var awal = new URLSearchParams(location.search).get('p');
        if (awal && produk(awal)) {
          stP.kecuali = awal; wrapD.classList.add('ada'); panel.hidden = false;
          renderDetail(awal); renderGrid(gP, stP);
        } else {
          renderGrid(gP, stP);
        }
      }

      /* ================= KATEGORI ================= */
      if (halaman === 'kategori') {
        var par = new URLSearchParams(location.search).get('k');
        var stK = { q: '', urut: 'Semua', kat: KATEGORI.some(function (k) { return k.id === par; }) ? par : null };
        var gK = $('prodGrid'), side = $('katSide');
        function renderSide() {
          var item = [{ id: null, nama: 'Semua Produk', ikon: IKON.semua }].concat(KATEGORI.map(function (k) { return { id: k.id, nama: k.nama, ikon: IKON[k.id] }; }));
          side.innerHTML = item.map(function (it) {
            return '<button type="button" class="kat-item' + (it.id === stK.kat ? ' aktif' : '') + '" data-k="' + (it.id || '') + '">' + it.ikon + '<span>' + esc(it.nama) + '</span></button>';
          }).join('');
        }
        side.addEventListener('click', function (e) {
          var b = e.target.closest('.kat-item'); if (!b) return;
          stK.kat = b.getAttribute('data-k') || null;
          try { history.replaceState(null, '', stK.kat ? '?k=' + stK.kat : location.pathname); } catch (err) {}
          renderSide(); renderGrid(gK, stK);
        });
        buatDropdown($('ddUrut'), 'Semua', function (v) { stK.urut = v; renderGrid(gK, stK); });
        $('cari').addEventListener('input', function () { stK.q = this.value.trim().toLowerCase(); renderGrid(gK, stK); });
        renderSide(); renderGrid(gK, stK); pasangKartu(gK, keDetail);
      }

      /* ================= PEMBELIAN ================= */
      if (halaman === 'pembelian') {
        var metode = 'Bayar di Tempat';
        var KEY_ORD = 'kdmp_orders_' + sesi.email;
        function simpanOrders(o) { try { localStorage.setItem(KEY_ORD, JSON.stringify(o)); } catch (e) {} }
        var orders = (function () {
          try { var o = JSON.parse(localStorage.getItem(KEY_ORD)); if (o) return o; } catch (e) {}
          var awal = [];
          if (sesi.email === DUMMY.email) {   // contoh pesanan awal sesuai desain
            awal = [{ id: 'ORD-0001', tgl: '2026-09-25T12:50:00', metode: 'Bayar di Tempat', status: 'Belum Bayar', items: [{ id: 'beras', v: '-', q: 1 }, { id: 'piring', v: 'Natural', q: 2 }] }];
          }
          simpanOrders(awal); return awal;
        })();
        function totalOrder(o) { return o.items.reduce(function (a, it) { return a + produk(it.id).harga * it.q; }, 0) + ONGKIR; }

        /* ---------- Tab ---------- */
        var tabs = document.querySelectorAll('.tab');
        function setTab(nama) {
          tabs.forEach(function (t) { var a = t.getAttribute('data-tab') === nama; t.classList.toggle('aktif', a); t.setAttribute('aria-selected', String(a)); });
          $('tabCheckout').hidden = nama !== 'checkout';
          $('tabPesanan').hidden = nama !== 'pesanan';
          try { history.replaceState(null, '', nama === 'pesanan' ? '?tab=pesanan' : location.pathname); } catch (e) {}
        }
        tabs.forEach(function (t) { t.addEventListener('click', function () { setTab(t.getAttribute('data-tab')); }); });

        /* ---------- Checkout ---------- */
        window.renderCheckout = renderCheckout;
        function renderCheckout() {
          var box = $('tabCheckout'), ls = cartValid();
          if (!ls.length) {
            box.innerHTML = '<div class="kosong-box">' + KERANJANG + '<p>Keranjang belanja Anda masih kosong.</p><a href="produk.html" data-wipe="auto" data-page="produk" class="btn-merah" style="display:inline-grid;place-items:center;text-decoration:none">Belanja Sekarang</a></div>';
            return;
          }
          var sub = 0;
          var baris = ls.map(function (l) {
            var p = produk(l.id), t = p.harga * l.q; sub += t;
            return '<div class="tbl-baris tbl-item" data-id="' + l.id + '" data-v="' + esc(l.v) + '">' +
              '<img src="' + p.img + '" alt="' + esc(p.nama) + '">' +
              '<div class="nama">' + esc(p.nama) + '</div><div class="c c4">' + esc(l.v) + '</div><div class="c c5">' + rp(p.harga) + '</div>' +
              '<div class="c c6"><span class="stp"><button type="button" data-act="kurang" aria-label="Kurangi">−</button><span>' + l.q + '</span><button type="button" data-act="tambah" aria-label="Tambah">+</button></span></div>' +
              '<div class="c c7">' + rp(t) + '</div><button type="button" class="hapus-baris" data-act="hapus" aria-label="Hapus">✕</button></div>';
          }).join('');
          box.innerHTML =
            '<div class="tbl"><div class="tbl-baris tbl-kepala"><span class="c3">Nama Produk</span><span class="c4">Variasi</span><span class="c5">Harga Satuan</span><span class="c6">Jumlah</span><span class="c7">Total Harga</span></div>' + baris + '</div>' +
            '<div class="metode"><span class="lbl">Metode Pembayaran</span><span class="titik">:</span><div class="seg" id="seg">' +
              '<button type="button" data-m="Bayar di Tempat" class="' + (metode === 'Bayar di Tempat' ? 'aktif' : '') + '">Bayar di Tempat</button>' +
              '<button type="button" data-m="QRIS" class="' + (metode === 'QRIS' ? 'aktif' : '') + '">QRIS</button></div></div>' +
            '<div class="garis-panel"></div>' +
            '<div class="bawah"><div><div class="info-box">' +
              '<div class="info-baris"><span class="info-lbl">Alamat</span><span class="v">' + esc(sesi.alamat) + '</span></div>' +
              '<div class="info-baris"><span class="info-lbl">Nomor HP</span><span class="v">' + esc(fmtTelp(sesi.telepon)) + '</span></div></div>' +
              '<div class="info-ubah">Alamat dan nomor HP diambil dari Data Akun Anda.</div></div>' +
              '<div class="ringkas-wrap"><div class="ringkas">' +
                '<div class="ring-baris"><span class="ring-lbl">Subtotal Pesanan</span><span class="ti">:</span><span class="v">' + rp(sub) + '</span></div>' +
                '<div class="ring-baris"><span class="ring-lbl">Subtotal Pengiriman</span><span class="ti">:</span><span class="v">' + rp(ONGKIR) + '</span></div>' +
                '<div class="ring-baris total"><span class="ring-lbl">Total Pembayaran</span><span class="ti">:</span><span class="v">' + rp(sub + ONGKIR) + '</span></div>' +
              '</div><button type="button" class="btn-merah btn-buat" id="btnBuat">Buat Pesanan</button></div></div>';
        }
        $('tabCheckout').addEventListener('click', function (e) {
          var m = e.target.closest('#seg button');
          if (m) { metode = m.getAttribute('data-m'); document.querySelectorAll('#seg button').forEach(function (b) { b.classList.toggle('aktif', b === m); }); return; }
          var a = e.target.closest('[data-act]');
          if (a) {
            var row = a.closest('.tbl-item'), id = row.getAttribute('data-id'), v = row.getAttribute('data-v');
            var l = cart.find(function (x) { return x.id === id && x.v === v; });
            if (l) {
              if (a.getAttribute('data-act') === 'tambah') l.q = Math.min(99, l.q + 1);
              else if (a.getAttribute('data-act') === 'kurang') l.q = Math.max(1, l.q - 1);
              else cart = cart.filter(function (x) { return x !== l; });
              simpanCart(); updateBadge(true); renderCheckout();
            }
            return;
          }
          if (e.target.closest('#btnBuat')) buatPesanan();
        });
        async function buatPesanan() {
          var ls = cartValid(); if (!ls.length) return;
          var btn = $('btnBuat'); btn.disabled = true;
          orders.unshift({ id: 'ORD-' + Date.now(), tgl: new Date().toISOString(), metode: metode, status: 'Belum Bayar',
            items: ls.map(function (l) { return { id: l.id, v: l.v, q: l.q }; }) });
          simpanOrders(orders);
          cart = []; simpanCart(); updateBadge(false);
          await showPopup({ judul: 'Pesanan berhasil dibuat', teks: 'Silakan lanjutkan pembayaran di tab Pesanan.', sapa: 'Metode: ' + metode, durasi: 2300 });
          renderCheckout();
          ddStatus.set('Belum Bayar'); stO.status = 'Belum Bayar';
          renderPesanan(); setTab('pesanan');
        }

        /* ---------- Pesanan ---------- */
        var stO = { q: '', status: 'Belum Bayar', urut: 'Terbaru' };
        var expand = {};
        var ddStatus = buatDropdown($('ddStatus'), 'Belum Bayar', function (v) { stO.status = v; renderPesanan(); });
        buatDropdown($('ddUrutPesanan'), 'Terbaru', function (v) { stO.urut = v; renderPesanan(); });
        $('cariPesanan').addEventListener('input', function () { stO.q = this.value.trim().toLowerCase(); renderPesanan(); });

        var KELAS = { 'Belum Bayar': '', 'Dikemas': 'dikemas', 'Dikirim': 'dikirim', 'Selesai': 'selesai', 'Dibatalkan': 'batal' };
        function itemHtml(it) {
          var p = produk(it.id);
          return '<div class="p-item"><img src="' + p.img + '" alt="' + esc(p.nama) + '"><div><div class="nm">' + esc(p.nama) + '</div><div class="vari">' + esc(it.v) + '</div></div>' +
            '<div class="kn"><span>x' + it.q + '</span><span>' + rp(p.harga * it.q) + '</span></div></div>';
        }
        function renderPesanan() {
          var list = orders.filter(function (o) {
            var cocokStatus = stO.status === 'Semua' || o.status === stO.status;
            var cocokCari = !stO.q || o.id.toLowerCase().indexOf(stO.q) > -1 || o.items.some(function (it) { return produk(it.id).nama.toLowerCase().indexOf(stO.q) > -1; });
            return cocokStatus && cocokCari;
          });
          list.sort(function (a, b) { return stO.urut === 'Terbaru' ? new Date(b.tgl) - new Date(a.tgl) : new Date(a.tgl) - new Date(b.tgl); });
          if (!list.length) {
            $('listPesanan').innerHTML = '<div class="kosong-box">' + KERANJANG + '<p>Belum ada pesanan' + (stO.status !== 'Semua' ? ' dengan status “' + esc(stO.status) + '”' : '') + '.</p></div>';
            return;
          }
          $('listPesanan').innerHTML = list.map(function (o) {
            var buka = !!expand[o.id], lebih = o.items.length > 1;
            var aksi = '';
            if (o.status === 'Belum Bayar') aksi = '<button type="button" class="btn-merah abu kecil" data-a="batal">Batalkan</button><button type="button" class="btn-merah" data-a="bayar">Bayar Pesanan</button>';
            else if (o.status === 'Dikemas') aksi = '<span class="info-status">Pesanan sedang dikemas koperasi</span><button type="button" class="btn-merah abu kecil" data-a="lanjut">Lanjut status (demo)</button>';
            else if (o.status === 'Dikirim') aksi = '<span class="info-status">Pesanan dalam pengiriman</span><button type="button" class="btn-merah kecil" data-a="lanjut">Pesanan Diterima</button>';
            else if (o.status === 'Selesai') aksi = '<span class="info-status">Terima kasih sudah berbelanja!</span>';
            else aksi = '<span class="info-status">Pesanan dibatalkan</span>';
            return '<article class="pesanan" data-id="' + o.id + '">' +
              '<span class="status ' + KELAS[o.status] + '">' + o.status + '</span>' +
              '<div class="pesanan-tgl"><span>' + tglTeks(o.tgl) + '</span><span>' + jamTeks(o.tgl) + '</span></div>' +
              itemHtml(o.items[0]) +
              (buka ? '<div class="p-lainnya">' + o.items.slice(1).map(itemHtml).join('') + '</div>' : '') +
              '<div class="p-total"><b>Total ' + o.items.length + ' Produk :</b><b>' + rp(totalOrder(o)) + '</b></div>' +
              '<div class="p-aksi"><div class="tengah">' + (lebih ? '<button type="button" class="btn-lihat' + (buka ? ' buka' : '') + '" data-a="lihat">' + (buka ? 'Sembunyikan' : 'Lihat Semua') + ' ' + TRI + '</button>' : '') + '</div><div class="kanan">' + aksi + '</div></div>' +
              '</article>';
          }).join('');
        }

        /* QR contoh (bukan QRIS asli) */
        function qrSvg(seed) {
          var n = 25, c = 8, h = 1779033703 ^ seed.length;
          for (var i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
          function rnd() { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
          var out = '<svg class="qr" viewBox="0 0 ' + n * c + ' ' + n * c + '" shape-rendering="crispEdges" role="img" aria-label="Contoh kode QRIS"><rect width="100%" height="100%" fill="#fff"/>';
          function zona(x, y) { return (x < 8 && y < 8) || (x >= n - 8 && y < 8) || (x < 8 && y >= n - 8); }
          for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (!zona(x, y) && rnd() > .5) out += '<rect x="' + x * c + '" y="' + y * c + '" width="' + c + '" height="' + c + '" fill="#2D2D2A"/>';
          [[0, 0], [n - 7, 0], [0, n - 7]].forEach(function (q) {
            out += '<rect x="' + q[0] * c + '" y="' + q[1] * c + '" width="' + 7 * c + '" height="' + 7 * c + '" fill="#2D2D2A"/>' +
              '<rect x="' + (q[0] + 1) * c + '" y="' + (q[1] + 1) * c + '" width="' + 5 * c + '" height="' + 5 * c + '" fill="#fff"/>' +
              '<rect x="' + (q[0] + 2) * c + '" y="' + (q[1] + 2) * c + '" width="' + 3 * c + '" height="' + 3 * c + '" fill="#A20021"/>';
          });
          return out + '</svg>';
        }

        function bayar(o) {
          var qris = o.metode === 'QRIS';
          var html = '<div class="md-kecil"><h2>' + (qris ? 'Bayar dengan QRIS' : 'Bayar di Tempat') + '</h2>' +
            (qris ? '<p>Scan kode di bawah ini dengan aplikasi pembayaran Anda.</p>' + qrSvg(o.id) + '<p style="font-size:12.5px">Kode ini hanya contoh (demo).</p>'
                  : '<p>Pesanan akan dibayar tunai saat barang diterima. Konfirmasi pesanan sekarang?</p>') +
            '<div class="total-bayar">' + rp(totalOrder(o)) + '</div>' +
            '<div class="md-aksi"><button type="button" class="btn-merah abu kecil" data-a="x">Kembali</button><button type="button" class="btn-merah kecil" data-a="ok">' + (qris ? 'Saya Sudah Bayar' : 'Konfirmasi') + '</button></div></div>';
          bukaModal(html, 'md-sempit', function (card, tutup) {
            card.addEventListener('click', async function (e) {
              var a = e.target.closest('[data-a]'); if (!a) return;
              if (a.getAttribute('data-a') === 'x') { tutup(); return; }
              tutup();
              o.status = 'Dikemas'; simpanOrders(orders);
              await showPopup({ judul: qris ? 'Pembayaran berhasil' : 'Pesanan dikonfirmasi', teks: 'Pesanan Anda sedang dikemas!', sapa: o.id, durasi: 2000 });
              stO.status = 'Dikemas'; ddStatus.set('Dikemas'); renderPesanan();
            });
          });
        }
        function batalkan(o) {
          var html = '<div class="md-kecil"><h2>Batalkan pesanan?</h2><p>Pesanan ' + esc(o.id) + ' akan dibatalkan dan tidak dapat dikembalikan.</p>' +
            '<div class="md-aksi"><button type="button" class="btn-merah abu kecil" data-a="x">Tidak</button><button type="button" class="btn-merah kecil" data-a="ok">Ya, Batalkan</button></div></div>';
          bukaModal(html, 'md-sempit', function (card, tutup) {
            card.addEventListener('click', function (e) {
              var a = e.target.closest('[data-a]'); if (!a) return;
              tutup();
              if (a.getAttribute('data-a') === 'ok') { o.status = 'Dibatalkan'; simpanOrders(orders); renderPesanan(); toast('Pesanan dibatalkan.', 'sukses'); }
            });
          });
        }
        $('listPesanan').addEventListener('click', function (e) {
          var a = e.target.closest('[data-a]'); if (!a) return;
          var o = orders.find(function (x) { return x.id === a.closest('.pesanan').getAttribute('data-id'); }); if (!o) return;
          var act = a.getAttribute('data-a');
          if (act === 'lihat') { expand[o.id] = !expand[o.id]; renderPesanan(); }
          else if (act === 'bayar') bayar(o);
          else if (act === 'batal') batalkan(o);
          else if (act === 'lanjut') { o.status = o.status === 'Dikemas' ? 'Dikirim' : 'Selesai'; simpanOrders(orders); stO.status = o.status; ddStatus.set(o.status); renderPesanan(); }
        });

        renderCheckout();
        renderPesanan();
        setTab(new URLSearchParams(location.search).get('tab') === 'pesanan' ? 'pesanan' : 'checkout');
      }
    })();
  }
})();
