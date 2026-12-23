// One animation clock drives the carousel, its spring motion and the background.
function createPhotoOrbit(photos, onOpen) {
  const root = document.querySelector('.orbit');
  const stage = root.querySelector('.orbit-stage');
  const track = root.querySelector('.orbit-track');
  const dots = root.querySelector('.orbit-dots');
  const counter = root.querySelector('.orbit-counter');
  const play = root.querySelector('.orbit-play');
  const grid = document.querySelector('.photo-grid');
  const mode = document.querySelector('.gallery-mode');
  const canvas = stage.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width:760px)');
  const wrap = (n, size) => ((n % size) + size) % size;
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const number = n => String(n).padStart(2, '0');
  const title = item => item.querySelector('strong').textContent;

  let items = photos, position = 0, target = 0, velocity = 0;
  let frame = 0, last = 0, time = 0, elapsed = 0, entrance = 0, burst = 0;
  let width = 0, height = 0, inView = false, modal = false, hovering = false;
  let drag = null, noClickUntil = 0, pointerX = 0, pointerY = 0, tiltX = 0, tiltY = 0;
  let playing = !reduced.matches;

  // Reuse seven slots even when the album grows. The outer two are invisible
  // at rest, ready to enter from either edge without an image swap on screen.
  const slots = Array.from({length:7}, () => {
    const el = document.createElement('button');
    el.type = 'button';
    el.hidden = true;
    el.className = 'orbit-slide';
    el.tabIndex = -1;
    track.append(el);
    return el;
  });

  const stars = Array.from({length:275}, (_, i) => ({
    angle:Math.random()*Math.PI*2, depth:Math.random(), speed:.02 + Math.random()*.065,
    size:.45 + Math.random()*1.3, tint:['#9edbff','#f7faff','#958aff','#66efff'][i%4]
  }));

  function resize() {
    if (root.hidden) return;
    const ratio = Math.min(devicePixelRatio || 1, 1.65);
    width = stage.clientWidth;
    height = stage.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * 1.13 * ratio);
    ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
    wake();
  }

  function space(dt) {
    if (!ctx || !width) return;
    ctx.clearRect(0, 0, width, height * 1.13);
    ctx.save();
    ctx.translate(width/2, height*.5);
    const speed = Math.min(1, Math.abs(velocity) * .16 + burst);
    const rays = narrow.matches ? 132 : stars.length;
    for (let i=0; i<rays; i++) {
      const star = stars[i];
      star.depth = (star.depth + dt*(star.speed + speed*.65)) % 1;
      const distance = .12 + .78 * star.depth;
      const angle = star.angle + time*.014;
      const x = Math.cos(angle)*width*distance;
      const y = Math.sin(angle)*height*distance;
      const radius = star.size*(.65+star.depth);
      ctx.globalAlpha = (.55+.38*Math.sin(3*time+i))*Math.min(1, (1-star.depth)*5);
      ctx.fillStyle = ctx.strokeStyle = star.tint;
      if (speed>.09) {
        ctx.beginPath();
        ctx.moveTo(x,y);
        ctx.lineTo(x*(1-speed*.22),y*(1-speed*.22));
        ctx.lineWidth = radius*.76;
        ctx.stroke();
      } else {
        ctx.fillRect(x-radius/2,y-radius/2,radius,radius);
        if (i%13===0) {
          ctx.fillRect(x-3*radius,y-.5,6*radius,1);
          ctx.fillRect(x-.5,y-3*radius,1,6*radius);
        }
      }
    }

    // Inclined ellipses, each with a bright moving head and a tapering tail.
    ctx.globalCompositeOperation = 'lighter';
    if (speed > .02) {
      // A ripple travels out through the orbital dust as the deck turns.
      const radius = Math.max(1, width*(.12 + (1-speed)*.72));
      const glow = ctx.createRadialGradient(0,0,0,0,0,radius);
      glow.addColorStop(0,'#162f6922');
      glow.addColorStop(.68,'#2530a533');
      glow.addColorStop(.94,'#5a72ffff');
      glow.addColorStop(1,'#64edff00');
      ctx.globalAlpha = speed*.54;
      ctx.fillStyle = glow;
      ctx.fillRect(-radius,-radius,radius*2,radius*2);
    }
    for (let i=0; i<3; i++) {
      const rx = width*(.49 + i*.035), ry = height*(.34 + i*.028);
      const angle = time*(.43 + .14*i) + i*2.1 + position*.72;
      const color = ['#448fff','#8852ff','#27cfff'][i];
      ctx.save();
      ctx.rotate([-.20,.21,-.08][i] + .06*Math.sin(time*.46+i));
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.globalAlpha = .28;
      ctx.beginPath();
      ctx.ellipse(0,0,rx,ry,0,0,2*Math.PI);
      ctx.stroke();
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
      for (let j=0; j<12; j++) {
        ctx.globalAlpha = (1-j/12)*.9;
        ctx.lineWidth = (1-j/12)*(2.4+speed*2);
        ctx.beginPath();
        ctx.ellipse(0,0,rx,ry,0,angle-(j+1)*.085,angle-j*.085+.005);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#dffaff';
      ctx.beginPath();
      ctx.arc(rx*Math.cos(angle),ry*Math.sin(angle),2.7,0,Math.PI*2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function paint() {
    const mobile = narrow.matches;
    const base = Math.round(position);
    const intro = 1 - Math.pow(1 - entrance, 4);
    const isWide = i => Number(items[wrap(i,items.length)].classList.contains('wide'));
    const left = Math.floor(position);
    const centralWidth = isWide(left)+(isWide(left+1)-isWide(left))*(position-left);
    for (let j=base-3; j<=base+3; j++) {
      const el = slots[wrap(j,slots.length)];
      const item = items[wrap(j, items.length)];
      const d = j - position, side = Math.sign(d), a = Math.abs(d);
      const front = j === target;
      const visible = a < (items.length === 2 ? 1.52 : 2.88);
      if (!visible) {
        el.hidden = true;
        el.removeAttribute('data-current');
        el.tabIndex = -1;
        continue;
      }
      el.hidden = false;
      if (el.item !== item) {
        const img = item.querySelector('img').cloneNode();
        img.loading = 'eager';
        img.alt = '';
        img.draggable = false;
        el.replaceChildren(img, item.querySelector('.photo-info').cloneNode(true),
          item.querySelector('.expand').cloneNode(true));
        el.classList.toggle('wide', item.classList.contains('wide'));
        el.item = item;
      }
      el.slide = j;
      if (front !== el.hasAttribute('data-current') || el.namedItem !== item) {
        el.toggleAttribute('data-current',front);
        el.tabIndex = front ? 0 : -1;
        el.setAttribute('aria-label',(front ? 'Open ' : 'Show ') + title(item));
        el.namedItem = item;
        if (front) {
          const thumb = item.querySelector('img');
          stage.style.setProperty('--glow','url("'+thumb.src+'")');
          if (!navigator.connection?.saveData && Math.abs(position-target)<1.1) {
            const detail = new Image();
            detail.src = item.href;
            detail.decode().then(() => {
              if (el.item===item) el.querySelector('img').src = detail.src;
            }).catch(() => {});
          }
        }
      }
      const closeness = Math.max(0,1-a);
      const spread = mobile ? .47 : .251 + .077*centralWidth;
      const x = width*side*(spread*Math.min(a,1) + (mobile ? .29 : .146)*Math.max(a-1,0));
      const y = height*(.035*Math.min(a,2) + (reduced.matches ? 0 : .014*Math.sin(time*1.15+j*.8)));
      const fan = (1-intro)*side;
      const scale = (1-.20*Math.min(a,1)-.15*Math.max(0,a-1))*(.22+.78*intro);
      const yaw = -side*Math.min(43,a*32) + 7*tiltX*closeness + 63*fan;
      const pitch = -6*tiltY*closeness + 28*(1-intro);
      const roll = side*Math.min(9,a*4.5) + 32*fan - clamp(velocity*.48,-5,5);
      el.style.transform = 'translate(-50%,-50%) translate3d('+ (x*intro)+'px,'+
        (y+(1-intro)*height*.33)+'px,0) perspective(1050px) rotateY('+yaw+'deg) rotateX('+
        pitch+'deg) rotateZ('+roll+'deg) scale('+scale+')';
      el.style.zIndex = String(100-Math.round(a*24));
      el.style.opacity = Math.min(1, intro*3)*clamp((items.length===2 ? 1.5 : 2.84)-a,0,1);
      el.style.filter = a<.01 ? 'none' : 'brightness('+(1-.23*Math.min(a,2))+')';
      el.style.setProperty('--sheen',(100 - 50*d - 22*tiltX*closeness - (1-intro)*150)+'%');
    }
  }
  function setPlaying(value) {
    playing = value;
    elapsed = 0;
    root.classList.toggle('paused', !value);
    play.setAttribute('aria-label',value ? 'Pause slideshow' : 'Play slideshow');
    counter.setAttribute('aria-live',value ? 'off' : 'polite');
    wake();
  }

  function select(next, manual = true) {
    if (manual) setPlaying(false);
    target = next;
    elapsed = 0;
    burst = .96;
    const active = wrap(next,items.length);
    dots.querySelector('[aria-current]')?.removeAttribute('aria-current');
    dots.children[active].setAttribute('aria-current','true');
    counter.textContent = number(active+1)+' / '+number(items.length);
    if (reduced.matches) position = target;
    wake();
  }

  function tick(now) {
    frame = 0;
    if (root.hidden || !inView || modal || document.hidden) return;
    const dt = last ? clamp((now-last)*.001,0,.045) : .016;
    last = now;
    const still = reduced.matches || (!playing && !drag && Math.abs(target-position)<.001 && Math.abs(velocity)<.01 && entrance===1);
    if (!still) time += dt;
    if (playing && !hovering && !drag && (elapsed += dt) > 5.4) select(target+1,false);
    if (reduced.matches) {
      position = target;
      velocity = burst = 0;
      entrance = 1;
    } else {
      entrance = Math.min(1, entrance+dt/1.18);
      burst = Math.max(0, burst-dt*1.8);
      if (!drag) {
        // Critically damped spring with the same timing at any refresh rate.
        const offset = position-target, rate = 10;
        const v = velocity+rate*offset, decay = Math.exp(-rate*dt);
        position = target+(offset+v*dt)*decay;
        velocity = (velocity-rate*v*dt)*decay;
        if (Math.abs(position-target)<.0004 && Math.abs(velocity)<.005) {
          position = target;
          velocity = 0;
        }
      }
    }
    play.style.setProperty('--elapsed', (elapsed/5.4*360)+'deg');
    tiltX += (pointerX-tiltX)*Math.min(1,dt*9);
    tiltY += (pointerY-tiltY)*Math.min(1,dt*9);
    space(still ? 0 : dt);
    paint();
    if (playing || (!reduced.matches && (drag || position!==target || entrance<1 || burst>0 ||
      Math.abs(tiltX-pointerX)+Math.abs(tiltY-pointerY)>.005))) wake();
    else last = 0;
  }

  function wake() {
    if (!frame && inView && !root.hidden && !modal && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function reset(nextItems) {
    items = nextItems;
    position = velocity = target = entrance = 0;
    drag = null;
    dots.replaceChildren(...items.map((item,i) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.setAttribute('aria-label','Go to '+title(item));
      dot.onclick = () => {
        const delta = wrap(i-target,items.length);
        select(target+(delta > items.length/2 ? delta-items.length : delta));
      };
      return dot;
    }));
    select(0,false);
  }

  function layout(view) {
    const orbit = view === 'orbit';
    mode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.view===view)));
    root.hidden = !orbit;
    grid.hidden = orbit;
    if (orbit) {
      entrance = 0;
      elapsed = 0;
      burst = 1;
      resize();
    } else if (!reduced.matches) {
      items.forEach((photo,i) => photo.animate?.([
        {opacity:0,transform:'perspective(750px) translateY(45px) rotateX(-32deg) scale(.78)'},
        {opacity:1,transform:'none'}
      ],{duration:620,delay:Math.min(i,6)*52,easing:'cubic-bezier(.16,.8,.26,1)',fill:'backwards'}));
    }
  }

  root.querySelector('.orbit-prev').onclick = () => select(target-1);
  root.querySelector('.orbit-next').onclick = () => select(target+1);
  play.onclick = () => setPlaying(!playing);
  mode.querySelectorAll('button').forEach(b => b.onclick = () => {
    if (b.getAttribute('aria-pressed') !== 'true') layout(b.dataset.view);
  });
  root.addEventListener('keydown',e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    select(target+(e.key==='ArrowRight' ? 1 : -1));
  });
  root.addEventListener('focusin', e => {
    if (e.target.matches(':focus-visible') && e.target !== play) setPlaying(false);
  });
  stage.addEventListener('click', e => {
    const button = e.target.closest('.orbit-slide');
    if (!button || (e.detail && performance.now()<noClickUntil)) return;
    if (button.slide === target) {
      setPlaying(false);
      onOpen(button.item, button);
    } else select(button.slide);
  });
  stage.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button!==0) return;
    drag = {id:e.pointerId, origin:e.clientX, start:position, moved:false, time:performance.now()};
    velocity = 0;
    wake();
  });
  stage.addEventListener('pointermove', e => {
    if (drag && drag.id===e.pointerId) {
      const dx = e.clientX - drag.origin;
      if (!drag.moved && Math.abs(dx)<7) return;
      if (!drag.moved) {
        stage.setPointerCapture(e.pointerId);
        drag.moved = true;
        stage.classList.add('dragging');
        setPlaying(false);
      }
      if (!reduced.matches) position = drag.start-dx/(width*(narrow.matches ? .62 : .34));
      wake();
    } else if (e.pointerType==='mouse' && !reduced.matches) {
      const box = stage.getBoundingClientRect();
      pointerX = clamp((e.clientX-box.left)/width*3-1.5,-1,1);
      pointerY = clamp((e.clientY-box.top)/height*2-1,-1,1);
      wake();
    }
  });
  function release(e) {
    if (!drag || drag.id!==e.pointerId) return;
    if (drag.moved) {
      const distance = drag.origin-e.clientX;
      const flick = Math.abs(distance)>30 && performance.now()-drag.time<430;
      const next = (flick && Math.abs(position-drag.start)<1) || reduced.matches
        ? Math.round(drag.start)+Math.sign(distance) : Math.round(position);
      select(e.type==='pointercancel' ? target : next);
      noClickUntil = performance.now()+280;
    }
    drag = null;
    stage.classList.remove('dragging');
    wake();
  }
  window.addEventListener('pointerup',release);
  window.addEventListener('pointercancel',release);
  stage.onpointerenter = e => {hovering = e.pointerType==='mouse';};
  stage.onpointerleave = () => {hovering=false;pointerX=pointerY=0;wake();};
  document.addEventListener('visibilitychange',()=>{last=0;wake();});
  reduced.addEventListener('change',() => {
    if (reduced.matches) {
      setPlaying(false);
      pointerX=pointerY=tiltX=tiltY=0;
      layout('grid');
    }
  });

  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    last = 0;
    if (inView) resize();
  }, {threshold:.05}).observe(stage);
  mode.hidden = false;
  reset(photos);
  setPlaying(!reduced.matches);
  layout(reduced.matches ? 'grid' : 'orbit');
  return {
    reset,
    get active() {return !root.hidden;},
    setModal(open, item) {
      modal = open;
      if (!open && !root.hidden) {
        const offset = items.indexOf(item)-wrap(target,items.length);
        position = target + offset;
        velocity = 0;
        select(position);
        wake();
      }
    }
  };
}
