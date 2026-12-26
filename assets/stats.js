// Penghitung kunjungan sederhana FStore: tanpa cookie, tanpa menyimpan IP/nama.
// Satu kunjungan per halaman per sesi browser dicatat ke Supabase.
(function () {
  try {
    var page = location.pathname || '/';
    var key = 'fstore_visit_' + page;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    fetch('https://lhzcwjrofiptipnanpji.supabase.co/rest/v1/visits', {
      method: 'POST',
      headers: {
        'apikey': 'sb_publishable_FAo-tLPsSr-m90j9cSSMcQ_iKId_J4Q',
        'Authorization': 'Bearer sb_publishable_FAo-tLPsSr-m90j9cSSMcQ_iKId_J4Q',
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      },
      body: JSON.stringify({ page: page }),
      keepalive: true
    }).catch(function () {});
  } catch (e) {}
})();
