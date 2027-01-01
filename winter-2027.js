
(() => {
  const START = Date.parse('2026-12-31T23:00:00Z');
  // Jan 16, 00:00 in Warsaw: Jan 15 is included in full.
  const END = Date.parse('2027-01-15T23:00:00Z');
  const KEY = 'ftb-holiday-2027-snow';
  const layer = document.querySelector('[data-snow]');
  const toggle = document.querySelector('[data-snow-toggle]');
  const decoration = document.querySelectorAll('[data-holiday]');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = window.matchMedia('(max-width: 600px)');
  let allow = true, timer, loadedCount = 0;
  try { allow = localStorage.getItem(KEY) !== 'off'; } catch {}
  function draw(count) {
    if (loadedCount === count) return;
    loadedCount = count;
    const flakes = document.createDocumentFragment();
    for (let i=0;i<count;i++) {
      const flake=document.createElement('i');
      flake.style.setProperty('--left', ((i*61.73+8)%100).toFixed(2)+'%');
      flake.style.setProperty('--size',(i%5===0?5:2+i%3)+'px');
      flake.style.setProperty('--alpha',(0.22+(i%6)*.075).toFixed(2));
      flake.style.setProperty('--fall',(10+(i*19)%13)+'s');
      flake.style.setProperty('--delay',(-1-(i*7.9)%22).toFixed(1)+'s');
      flake.style.setProperty('--drift',(((i*19)%63)-29)+'px');
      flakes.append(flake);
    }
    layer.replaceChildren(flakes);
  }
  function update() {
    clearTimeout(timer);
    const now=Date.now();
    const active=now>=START && now<END;
    document.documentElement.classList.toggle('seasonal',active);
    decoration.forEach(el=>{el.hidden=!active;});
    const snow=active && allow && !reduced.matches;
    if(layer){layer.hidden=!snow;draw(snow?(narrow.matches?17:31):0);}
    if(toggle){
      toggle.hidden=!active || reduced.matches;
      toggle.textContent=allow?'Снег: вкл.':'Снег: выкл.';
      toggle.setAttribute('aria-pressed',String(allow && !reduced.matches));
    }
    const edge=now<START?START:(active?END:0);
    if(edge)timer=setTimeout(update,Math.min(edge-now,2147483000));
  }
  toggle?.addEventListener('click',()=>{
    allow=!allow;
    try{localStorage.setItem(KEY,allow?'on':'off');}catch{}
    update();
  });
  document.addEventListener('visibilitychange',update);
  window.addEventListener('pageshow',update);
  window.addEventListener('focus',update);
  reduced.addEventListener?.('change',update);
  narrow.addEventListener?.('change',update);
  update();
})();
