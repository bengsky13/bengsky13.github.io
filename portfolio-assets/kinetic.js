(() => {
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const fine=matchMedia('(hover:hover) and (pointer:fine)');
  for(const card of document.querySelectorAll('.cards .card')){
    card.addEventListener('pointermove',event=>{
      if(!fine.matches || reduce.matches) return;
      const rect=card.getBoundingClientRect();
      const x=(event.clientX-rect.left)/rect.width;
      const y=(event.clientY-rect.top)/rect.height;
      card.style.setProperty('--mx',x*100+'%');
      card.style.setProperty('--my',y*100+'%');
      card.style.setProperty('--rx',(0.5-y)*7+'deg');
      card.style.setProperty('--ry',(x-0.5)*7+'deg');
    });
  }
  if(!reduce.matches && 'IntersectionObserver' in window){
    const reveal=new IntersectionObserver(entries=>{
      let delay=0;
      for(const entry of entries){
        if(!entry.isIntersecting) continue;
        const el=entry.target;
        reveal.unobserve(el);
        if(entry.boundingClientRect.top<50) continue;
        el.style.setProperty('--delay',delay+'ms');
        el.classList.add('enter');
        el.addEventListener('animationend',()=>el.classList.remove('enter'),{once:true});
        delay=Math.min(220,delay+50);
      }
    });
    document.querySelectorAll('.home .heading, .cards .card, .results li, .home .posts a, .contact').forEach(el=>reveal.observe(el));
  }
})();
