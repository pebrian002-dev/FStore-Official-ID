
const menuBtn=document.getElementById('menu-btn'),overlay=document.getElementById('menu-overlay');
if(menuBtn&&overlay){menuBtn.addEventListener('click',()=>overlay.classList.remove('hidden'));
document.getElementById('menu-backdrop').addEventListener('click',()=>overlay.classList.add('hidden'));}
const search=document.getElementById('search');
if(search){search.addEventListener('input',()=>{const q=search.value.trim().toLowerCase();let shown=0;
document.querySelectorAll('[data-search]').forEach(el=>{const ok=el.dataset.search.toLowerCase().includes(q);el.style.display=ok?'':'none';if(ok)shown++;});
const empty=document.getElementById('empty');if(empty)empty.style.display=shown?'none':'block';});}
