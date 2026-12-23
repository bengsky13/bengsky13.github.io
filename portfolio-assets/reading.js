(() => {
  const search = document.querySelector('#search');
  if (search) {
    const entries = [...document.querySelectorAll('[data-post]')];
    const count = document.querySelector('#count');
    const filter = () => {
      const terms = search.value.trim().toLowerCase().split(/\s+/);
      let hits = 0;
      for (const entry of entries) {
        const text = (entry.innerText || entry.textContent).toLowerCase() + ' ' + entry.dataset.keywords.toLowerCase();
        entry.hidden = !terms.every(t => text.includes(t));
        if (!entry.hidden) hits++;
      }
      count.textContent = hits + (hits === 1 ? ' writeup' : ' writeups');
      document.querySelector('#empty').hidden = hits !== 0;
    };
    search.parentElement.hidden = false;
    search.addEventListener('input',filter);
    document.querySelector('#clear').addEventListener('click',() => {
      search.value = '';
      filter();
      search.focus();
    });
    filter();
  }
  const article = document.querySelector('article.prose');
  if (!article) return;
  const progress = document.querySelector('#progress');
  const toc = document.querySelector('#toc');
  const links = [];
  if (toc) {
    const headings = [...article.querySelectorAll('h1, h2, h3, h4')];
    const first = Math.min(...headings.map(h => Number(h.tagName[1])));
    const outline = document.querySelector('#outline');
    const compact = window.matchMedia('(max-width: 900px)');
    const details = toc.querySelector('details');
    const fit = () => { details.open = !compact.matches; };
    fit();
    compact.addEventListener('change',fit);
    headings.forEach((heading,i) => {
      const level = Number(heading.tagName[1]);
      if (level > first + 1 || !heading.textContent.trim()) return;
      if (!heading.id) heading.id = 'section-' + (i+1);
      const a = document.createElement('a');
      a.href = '#' + encodeURIComponent(heading.id);
      a.textContent = heading.textContent.trim();
      if (level > first) a.className = 'sub';
      a.addEventListener('click', () => { if(compact.matches) details.open = false; });
      outline.append(a);
      links.push({heading,a});
    });
    toc.hidden = !links.length;
  }
  let last, pending = false;
  const track = () => {
    pending = false;
    const bounds = article.getBoundingClientRect();
    const fraction = (window.innerHeight - bounds.top) / Math.max(1,bounds.height);
    progress.style.transform = 'scaleX(' + Math.min(1,Math.max(0,fraction)) + ')';
    let current;
    for (const link of links) {
      if(link.heading.getBoundingClientRect().top > 125) break;
      current = link.a;
    }
    if (last === current) return;
    last?.removeAttribute('aria-current');
    current?.setAttribute('aria-current','location');
    if(current && toc.querySelector('details').open) {
      const inner = current.parentElement;
      const y = current.getBoundingClientRect().top - inner.getBoundingClientRect().top;
      if(y < 0 || y + current.offsetHeight > inner.clientHeight) inner.scrollTop += y - inner.clientHeight / 3;
    }
    last = current;
  };
  const refresh = () => { if(!pending) { pending=true; requestAnimationFrame(track); } };
  window.addEventListener('scroll',refresh,{passive:true});
  window.addEventListener('resize',refresh);
  window.addEventListener('load',refresh);
  track();
})();
