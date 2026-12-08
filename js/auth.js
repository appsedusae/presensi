/* =====================================================================
   auth.js — Halaman masuk dengan "Sign in with Google" (Google Identity
   Services, OAuth 2.0). Daftar akun Google tampil di dalam tombol sehingga
   pegawai yang punya banyak akun di HP bisa memilih akun yang benar.
   1) Memuat GIS, menampilkan tombol Google (client ID dari auth.config)
   2) GIS memberi ID token + nonce acak buatan aplikasi ini
   3) Token & nonce dikirim ke API (auth.tukar) → diverifikasi di server ke
      Google → token sesi 7 hari terikat perangkat
   ===================================================================== */
import { api, sesi, deviceId, infoPerangkat, LS, DEMO } from './core/api.js';
import { esc, ic, modal, sibuk, toast } from './core/util.js';

const GOOGLE = `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;

async function konfigurasi() {
  const c = LS.get('pp_cfg');
  if (c && Date.now() - c.t < 6 * 3600e3 && c.data.googleClientId) return c.data;
  const data = await api('auth.config');
  LS.set('pp_cfg', { t: Date.now(), data });
  return data;
}

export function renderLogin(root, { pesan = '', jenis = 'bad', onMasuk } = {}) {
  document.body.className = 'mode-login';
  const cfgLokal = (LS.get('pp_cfg') || {}).data || {};
  const instansi = cfgLokal.instansi || (window.APP_CONFIG || {}).NAMA_INSTANSI || 'Nama Instansi';
  root.innerHTML = `
  <main class="login">
    <section class="login-hero">
      <div class="row gap-12">
        <span class="logo">${ic('fingerprint')}</span>
        <div style="text-align:left"><div class="h-sm" style="color:#fff">PRESENSI PEGAWAI</div><div style="color:#93C5FD;font-weight:600" id="lg-inst">${esc(instansi)}</div></div>
      </div>
      <div class="phone-art" aria-hidden="true"><div class="oval"><div class="scan"></div></div>
        <div class="chip"><span class="badge b-ok">${ic('verified_user', 'fill')}</span><div><b>Biometrik anti-pemalsuan</b><div class="tiny muted">Uji kehidupan aktif</div></div></div></div>
      <div>
        <div class="row" style="color:#93C5FD;font-weight:600;letter-spacing:.12em;font-size:12px">${ic('verified', 'sm')} SISTEM PRESENSI TERINTEGRASI</div>
        <h1 class="mt-12">Hadir tepat,<br>tercatat akurat.</h1>
        <p class="lead">Presensi digital dengan verifikasi wajah, uji kehidupan, dan validasi GPS berlapis untuk instansi Anda.</p>
      </div>
      <div class="col gap-16 fitur-list">
        <div class="fitur">${ic('face')}<div><b>Verifikasi Wajah & Uji Kehidupan</b><span>Tantangan acak dari server (kedip, tengok, senyum) dan foto audit.</span></div></div>
        <div class="fitur">${ic('location_on')}<div><b>Lokasi Tervalidasi Berlapis</b><span>Multi-sampel GPS, radius dihitung ulang di server, deteksi pola lokasi palsu.</span></div></div>
        <div class="fitur">${ic('monitoring')}<div><b>Laporan & Lembur Otomatis</b><span>Rekap harian, lembur hanya bila disetujui, ekspor Excel & PDF.</span></div></div>
      </div>
      <div class="row between kaki-hero" style="margin-top:auto;color:#A5B4FC;font-size:12px;border-top:1px solid rgba(255,255,255,.1);padding-top:16px">
        <span>PWA · Google Apps Script</span><span id="lg-versi">Versi 1.0</span>
      </div>
    </section>
    <section class="login-side">
      <div class="card login-card">
        <div class="h-sm muted">SINGLE SIGN-ON INSTANSI</div>
        <h2 class="h-lg mt-8" style="text-transform:none;letter-spacing:.01em;font-size:24px">Selamat Datang</h2>
        <p class="muted" style="margin:6px 0 20px;font-size:15px">Masuk dengan akun Google yang terdaftar di bagian kepegawaian.</p>
        ${DEMO ? `
          <div class="note warn mb-12">${ic('science')}<div><b>Mode demo.</b> URL API belum diisi di <code>js/config.js</code>. Data di bawah ini contoh dan tidak disimpan.</div></div>
          <div class="col gap-12">
            <button class="btn-google btn" data-demo="pegawai">${ic('badge')} Masuk sebagai Pegawai (demo)</button>
            <button class="btn-google btn" data-demo="admin">${ic('admin_panel_settings')} Masuk sebagai Admin (demo)</button>
          </div>` : `
          <div id="gsi-wadah" class="gsi-wadah" aria-live="polite"><button class="btn btn-google" id="btn-google" disabled>${GOOGLE} Memuat Google…</button></div>`}
        <div class="note mt-16">${ic('smartphone')}<div><b>Aktivasi perangkat terikat</b><br>Perangkat ini otomatis didaftarkan atas nama Anda saat login pertama. Ganti HP? Hubungi admin kepegawaian.</div></div>
        <div id="lg-pesan" class="mt-12">${pesan ? `<div class="note ${jenis}">${ic(jenis === 'bad' ? 'error' : jenis === 'warn' ? 'hourglass_top' : 'info')}<div>${esc(pesan)}</div></div>` : ''}</div>
        <div class="center mt-16"><button class="btn link small" id="btn-darurat">Akses darurat admin</button></div>
        <hr class="divider">
        <div class="center tiny faint">${ic('lock', 'sm')} Template wajah dienkripsi AES-256 · Data dilindungi sesuai UU PDP No. 27/2022</div>
      </div>
    </section>
  </main>`;

  const kotak = root.querySelector('#lg-pesan');
  const tampil = (t, j = 'bad') => { kotak.innerHTML = `<div class="note ${j}">${ic(j === 'bad' ? 'error' : 'info')}<div>${esc(t)}</div></div>`; };

  konfigurasi().then(c => {
    const el = root.querySelector('#lg-inst'); if (el && c.instansi) el.textContent = c.instansi;
    const v = root.querySelector('#lg-versi'); if (v && c.versi) v.textContent = 'Versi ' + c.versi;
  }).catch(() => {});

  if (!DEMO) siapkanGoogle(root, tampil, onMasuk);

  root.querySelectorAll('[data-demo]').forEach(b => b.onclick = () => sibuk(b, async () => {
    LS.set('pp_demo_peran', b.dataset.demo);
    const r = await api('auth.tukar', { idt: 'demo', dv: deviceId(), info: infoPerangkat() });
    sesi.simpan(r);
    LS.set('pp_mode', b.dataset.demo);
    onMasuk && onMasuk();
  }));

  root.querySelector('#btn-darurat').onclick = () => aksesDarurat(onMasuk);
}

let _gsiMuat = null;
function muatGsi() {
  if (window.google && google.accounts && google.accounts.id) return Promise.resolve();
  return _gsiMuat || (_gsiMuat = new Promise((ok, gagal) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.defer = true;
    s.onload = () => ok();
    s.onerror = () => { _gsiMuat = null; gagal(new Error('Tidak dapat memuat layanan Google. Periksa koneksi internet.')); };
    document.head.appendChild(s);
  }));
}

async function siapkanGoogle(root, tampil, onMasuk) {
  const wadah = root.querySelector('#gsi-wadah');
  try {
    const [c] = await Promise.all([konfigurasi(), muatGsi()]);
    if (!c.googleClientId) {
      wadah.innerHTML = `<button class="btn btn-google" disabled>${GOOGLE} Masuk dengan Google</button>`;
      tampil('Login Google belum dikonfigurasi. Admin perlu mengisi GOOGLE_CLIENT_ID di Script Properties API.', 'warn');
      return;
    }
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
    google.accounts.id.initialize({
      client_id: c.googleClientId,
      nonce,
      use_fedcm_for_prompt: true,
      callback: async resp => {
        wadah.classList.add('sibuk');
        tampil('Memverifikasi akun & perangkat…', 'info');
        try { await tukarGoogle(resp.credential, nonce); onMasuk && onMasuk(); }
        catch (e) {
          wadah.classList.remove('sibuk');
          tampil(e.msg || e.message, e.code === 'PERANGKAT_MENUNGGU' || e.code === 'PENDING_APPROVAL' ? 'warn' : 'bad');
        }
      }
    });
    wadah.innerHTML = '';
    google.accounts.id.renderButton(wadah, {
      type: 'standard', theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', logo_alignment: 'left',
      locale: 'id', width: Math.min(360, Math.max(220, (wadah.clientWidth || 320)))
    });
  } catch (e) {
    wadah.innerHTML = `<button class="btn btn-google" id="btn-coba">${GOOGLE} Coba muat ulang</button>`;
    wadah.querySelector('#btn-coba').onclick = () => { wadah.innerHTML = ''; siapkanGoogle(root, tampil, onMasuk); };
    tampil(e.msg || e.message);
  }
}

/** Tukar ID token Google (+ nonce) ke sesi aplikasi. */
export async function tukarGoogle(idt, nonce) {
  const r = await api('auth.tukar', { idt, nonce, dv: deviceId(), info: infoPerangkat() });
  sesi.simpan(r);
  return r;
}

function aksesDarurat(onMasuk) {
  const m = modal({
    judul: 'Akses darurat admin',
    sub: 'Hanya untuk keadaan login Google bermasalah. Sandi dibuat saat setup (lihat Execution log Apps Script). 5x salah = terkunci 15 menit.',
    isi: `<div class="col gap-12"><div class="field"><label>Username</label><input class="input" id="dr-u" autocomplete="username" value="darurat"></div>
      <div class="field"><label>Sandi</label><input class="input" id="dr-p" type="password" autocomplete="current-password"></div><div id="dr-e"></div></div>`,
    kaki: `<button class="btn ghost" data-tutup>Batal</button><button class="btn" id="dr-ok">Masuk</button>`
  });
  const ok = m.el.querySelector('#dr-ok');
  ok.onclick = () => sibuk(ok, async () => {
    try {
      const r = await api('auth.darurat', { user: m.el.querySelector('#dr-u').value, pass: m.el.querySelector('#dr-p').value, dv: deviceId() });
      sesi.simpan(r); LS.set('pp_mode', 'admin'); m.tutup(); toast('Masuk dengan akses darurat (berlaku 12 jam).', 'warn'); onMasuk && onMasuk();
    } catch (e) { m.el.querySelector('#dr-e').innerHTML = `<div class="note bad">${ic('error')}<div>${esc(e.msg || e.message)}</div></div>`; }
  });
}

export async function keluar(semua = false) {
  try { await api('auth.keluar', { semua }); } catch { /* tetap keluar */ }
  sesi.hapus();
  LS.del('pp_mode');
  location.hash = '';
  location.reload();
}
