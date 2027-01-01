const scene = document.querySelector('.scene');
const pointing = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
if (scene) {
  function reset() { scene.style.removeProperty('--rx'); scene.style.removeProperty('--ry'); }
  scene.addEventListener('pointermove', (event) => {
    if (!pointing.matches) return;
    const rect = scene.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - .5;
    const y = (event.clientY - rect.top) / rect.height - .5;
    scene.style.setProperty('--rx', (-9 * y).toFixed(2) + 'deg');
    scene.style.setProperty('--ry', (9 * x).toFixed(2) + 'deg');
  }, {passive:true});
  scene.addEventListener('pointerleave', reset);
  pointing.addEventListener?.('change', reset);
}