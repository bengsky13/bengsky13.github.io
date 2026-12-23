(() => {
  const filter = document.querySelector('.album-filter');
  const buttons = [...filter.querySelectorAll('button')];
  const photos = [...document.querySelectorAll('.photo-grid .photo')];
  const viewer = document.querySelector('#viewer');
  const stage = viewer.querySelector('.viewer-stage');
  const image = viewer.querySelector('#full-photo');
  const strip = viewer.querySelector('.filmstrip');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let album = photos;
  let index = 0;
  let orbit;
  let origin;

  function animate(node, frames, duration, delay = 0) {
    if (!reduce.matches && node.animate) {
      node.animate(frames, {duration, delay, easing:'cubic-bezier(.2,.8,.22,1)', fill:'backwards'});
    }
  }

  function positionFilter() {
    const active = filter.querySelector('[aria-pressed=true]');
    filter.style.setProperty('--x', active.offsetLeft + 'px');
    filter.style.setProperty('--w', active.offsetWidth + 'px');
  }

  function showGroup(button) {
    if (button.getAttribute('aria-pressed') === 'true') return;
    const previous = new Map(album.map(photo => [photo, photo.getBoundingClientRect()]));
    buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    positionFilter();
    const group = button.textContent.trim();
    photos.forEach(photo => {
      photo.getAnimations?.().forEach(animation => animation.cancel());
      photo.hidden = group !== 'All' && photo.dataset.group !== group;
    });
    album = photos.filter(photo => !photo.hidden);
    document.querySelector('#photo-count').textContent = album.length + ' photos';
    orbit?.reset(album);
    if (orbit?.active) return;
    album.forEach((photo, i) => {
      const old = previous.get(photo);
      const now = photo.getBoundingClientRect();
      const dx = old ? old.left - now.left + (old.width - now.width) / 2 : 0;
      const dy = old ? old.top - now.top + (old.height - now.height) / 2 : 25;
      const scale = old ? Math.min(old.width / now.width, 1.16) : .95;
      animate(photo, [
        {transform:'translate(' + dx + 'px,' + dy + 'px) scale(' + scale + ')', opacity:old ? .8 : 0},
        {transform:'none', opacity:1}
      ], 480, Math.min(i, 5) * 24);
    });
  }

  filter.hidden = false;
  positionFilter();
  filter.classList.add('ready');
  buttons.forEach(button => button.addEventListener('click', () => showGroup(button)));
  if (window.ResizeObserver) new ResizeObserver(positionFilter).observe(filter);
  else window.addEventListener('resize', positionFilter);

  if ('IntersectionObserver' in window && !reduce.matches) {
    const reveal = new IntersectionObserver(entries => {
      let order = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        reveal.unobserve(entry.target);
        animate(entry.target, [
          {opacity:0, transform:'translateY(28px) scale(.97)'},
          {opacity:1, transform:'none'}
        ], 600, order++ * 65);
      }
    }, {rootMargin:'40px 0px'});
    photos.forEach(photo => reveal.observe(photo));
  }

  // Plain links still open the full photographs when dialogs are unavailable.
  if (!viewer.showModal) return;

  // Split the outgoing frame into staggered glass panels while the next shot lands.
  function sweep(direction) {
    viewer.querySelector('.viewer-shards')?.remove();
    if (!direction || reduce.matches || !image.naturalWidth || !image.animate) return;
    const box = image.getBoundingClientRect();
    const layer = document.createElement('div');
    layer.className = 'viewer-shards';
    layer.setAttribute('aria-hidden','true');
    const count = innerWidth < 760 ? 6 : 10;
    const width = box.width/count;
    for (let i=0; i<count; i++) {
      const fragment = document.createElement('i');
      const wave = direction > 0 ? i : count-1-i;
      Object.assign(fragment.style,{
        left:box.left+i*width+'px', top:box.top+'px',
        width:width+.6+'px', height:box.height+'px',
        backgroundImage:'url("'+image.src+'")',
        backgroundSize:box.width+'px '+box.height+'px',
        backgroundPosition:-i*width+'px 0'
      });
      layer.append(fragment);
      const flight = fragment.animate([
        {transform:'none',opacity:1},
        {transform:'perspective(650px) translate3d('+(-direction*width*1.7)+'px,'+
          ((i-count/2)*17)+'px,-140px) rotateY('+(-direction*92)+'deg)',opacity:0}
      ],{duration:400,delay:wave*21,fill:'both',easing:'cubic-bezier(.45,0,.25,1)'});
      if (wave === count-1) flight.onfinish = () => layer.remove();
    }
    viewer.append(layer);
  }

  function display(next, direction = 0) {
    image.getAnimations?.().forEach(animation => animation.cancel());
    sweep(direction);
    index = (next + album.length) % album.length;
    const photo = album[index];
    const thumb = photo.querySelector('img');
    const title = photo.querySelector('strong').textContent;
    const year = photo.querySelector('small').textContent;
    viewer.querySelector('#photo-name').textContent = title + ' · ' + year;
    viewer.querySelector('#photo-index').textContent = (index + 1) + ' / ' + album.length;
    viewer.querySelector('#photo-source').href = photo.dataset.source;
    image.alt = thumb.alt;
    image.src = thumb.src;
    viewer.style.setProperty('--ambient','url("'+thumb.src+'")');
    const full = new Image();
    full.src = photo.href;
    full.decode().then(() => {
      if (viewer.open && album[index] === photo) image.src = full.src;
    }).catch(() => {}); // Keep the preview visible if the larger file is unavailable.
    const rect = origin.getBoundingClientRect();
    const start = direction ? 'perspective(1200px) translateX('+direction*100+'px) rotateY('+
      direction*24+'deg) scale(.78)' :
      'translate('+(rect.left+rect.width/2-innerWidth/2)+'px,'+
      (rect.top+rect.height/2-innerHeight/2)+'px) scale(.56)';
    animate(image,[{opacity:0,transform:start},{opacity:1,transform:'none'}],620,direction ? 80 : 0);
    animate(viewer.querySelector('.viewer-caption'),[
      {opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}
    ],400,140);

    strip.querySelector('[aria-current]')?.removeAttribute('aria-current');
    const current = strip.children[index];
    current.setAttribute('aria-current', 'true');
    strip.scrollTo({
      left:current.offsetLeft - strip.offsetLeft + (current.offsetWidth - strip.clientWidth) / 2,
      behavior:reduce.matches || !direction ? 'instant' : 'smooth'
    });
  }

  function openViewer(photo, trigger) {
    origin = trigger;
    orbit?.setModal(true);
    strip.replaceChildren(...album.map((item, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', item.getAttribute('aria-label'));
      const preview = new Image();
      preview.src = item.querySelector('img').src;
      preview.alt = '';
      button.append(preview);
      button.addEventListener('click', () => display(i, Math.sign(i - index)));
      return button;
    }));
    viewer.showModal();
    display(album.indexOf(photo));
  }

  photos.forEach(photo => photo.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    openViewer(photo, photo);
  }));

  viewer.addEventListener('close', () => {
    viewer.querySelector('.viewer-shards')?.remove();
    orbit?.setModal(false, album[index]);
  });
  if (typeof createPhotoOrbit === 'function' && window.ResizeObserver && window.IntersectionObserver) {
    orbit = createPhotoOrbit(photos,openViewer);
  }

  const step = direction => display(index + direction, direction);
  viewer.querySelector('#prev-photo').addEventListener('click', () => step(-1));
  viewer.querySelector('#next-photo').addEventListener('click', () => step(1));
  viewer.querySelector('#close-photo').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', e => {
    if (e.target === viewer || e.target === stage) viewer.close();
  });
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });

  let start;
  stage.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  stage.addEventListener('touchend', event => {
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    const dy = end.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
  }, {passive:true});
})();
