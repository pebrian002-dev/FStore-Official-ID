
const menuBtn=document.getElementById('menu-btn'),overlay=document.getElementById('menu-overlay');
if(menuBtn&&overlay){menuBtn.addEventListener('click',()=>overlay.classList.remove('hidden'));
document.getElementById('menu-backdrop').addEventListener('click',()=>overlay.classList.add('hidden'));}
const search=document.getElementById('search');
if(search){search.addEventListener('input',()=>{const q=search.value.trim().toLowerCase();let shown=0;
document.querySelectorAll('[data-search]').forEach(el=>{const ok=el.dataset.search.toLowerCase().includes(q);el.style.display=ok?'':'none';if(ok)shown++;});
const empty=document.getElementById('empty');if(empty)empty.style.display=shown?'none':'block';});}

// Pengumuman toko dijeda
(function(){
  const bar=document.createElement('div');
  bar.className='store-paused-bar';
  bar.setAttribute('role','alert');
  bar.innerHTML='<strong>Pengumuman:</strong> Toko sedang dijeda sementara. Pemesanan belum dapat dilakukan sampai toko dibuka kembali. Terima kasih atas pengertiannya.';
  const main=document.querySelector('main');
  if(main)main.prepend(bar);
  const modal=document.createElement('div');
  modal.className='store-paused-modal hidden';
  modal.innerHTML='<div class="store-paused-backdrop"></div><div class="store-paused-box" role="alertdialog" aria-modal="true" aria-labelledby="pausedTitle"><span class="store-paused-icon">!</span><h2 id="pausedTitle">Toko Sedang Libur</h2><p>Mohon maaf, toko sedang dijeda sementara sehingga pemesanan belum dapat dilakukan. Silakan kembali lagi nanti setelah toko dibuka kembali.</p><button type="button" class="btn btn-green store-paused-close">Mengerti</button></div>';
  document.body.appendChild(modal);
  const close=()=>modal.classList.add('hidden');
  modal.querySelector('.store-paused-close').addEventListener('click',close);
  modal.querySelector('.store-paused-backdrop').addEventListener('click',close);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
  document.querySelectorAll('a[href*="wa.me"]').forEach(a=>{
    const label=(a.textContent||'').trim().toLowerCase();
    if(label.includes('order')||label.includes('chat admin')||label.includes('tanya admin')){
      a.addEventListener('click',e=>{e.preventDefault();modal.classList.remove('hidden');modal.querySelector('.store-paused-close').focus();});
    }
  });
})();
