const select = s => document.querySelector(s);
const themeButton = select('#theme');
function applyTheme(theme) {
  const dark = theme === 'dark';
  document.documentElement.dataset.theme = theme;
  select('meta[name="theme-color"]').content = dark ? '#07090d' : '#fbfcff';
  const label = dark ? 'Switch to light theme' : 'Switch to dark theme';
  themeButton.setAttribute('aria-label',label);
  themeButton.title = label;
}
applyTheme(document.documentElement.dataset.theme);
themeButton.hidden = false;
themeButton.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  try { localStorage.setItem('bengsky-theme',next); } catch {}
});
window.addEventListener('storage',event => {
  if (event.key === 'bengsky-theme' || event.key === null)
    applyTheme(event.newValue === 'light' ? 'light' : 'dark');
});
window.addEventListener('pageshow', () => {
  try { applyTheme(localStorage.getItem('bengsky-theme') === 'light' ? 'light' : 'dark'); } catch {}
});
const clock = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit'});
function updateClock(){ select('#clock').textContent = clock.format(new Date())+' WIB'; }
if(select('#clock')) { updateClock(); setInterval(updateClock,10000); }
select('#year').textContent = new Date().getFullYear();
const menu = select('#nav'), toggle = select('#toggle');
function setMenu(open) {
  menu.classList.toggle('open',open);
  toggle.setAttribute('aria-expanded',String(open));
  toggle.querySelector('use').setAttribute('href',open?'#cross':'#menu');
}
toggle.addEventListener('click',()=>setMenu(!menu.classList.contains('open')));
document.addEventListener('click',e=>{if(!toggle.contains(e.target)) setMenu(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape' && menu.classList.contains('open')){setMenu(false);toggle.focus();}});
if (document.body.classList.contains('home')) {
  const links = [...menu.querySelectorAll('a')];
  const sections = ['#top','#research','#ctf','#challenges','#writeups','#galery'].map(select);
  function highlight(){
    const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 3;
    let active = 0;
    sections.forEach((section, i) => { if(section.getBoundingClientRect().top <= 110) active = i; });
    if(bottom) active = sections.length - 1;
    links.forEach((a,i) => {
      if (i === active) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll',highlight,{passive:true});
  highlight();
}
let reset;
select('#copyMail').addEventListener('click',async()=>{
  const label=select('#feedback'),email=select('.email a');
  try {await navigator.clipboard.writeText(email.textContent);label.textContent='Email copied';}
  catch {window.getSelection().selectAllChildren(email);label.textContent='Email selected. Copy to clipboard.';}
  clearTimeout(reset);
  reset=setTimeout(()=>{label.textContent='';},3000);
});
