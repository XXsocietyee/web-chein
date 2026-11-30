import './styles/build-motion.css';

const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const hero = document.querySelector('.blueprint-hero');
const cube = document.querySelector('.cy-hero-cube');
const route = document.querySelector('.cy-method-illustration');
const rider = document.querySelector('.cy-route-rider');
const revealTargets = document.querySelectorAll('.hero-copy article, .compare-card, .cinema-content, .protocol-heading, .focus-title, .focus-copy, .adv-card, .cta-logo');
const illustrations = [...document.querySelectorAll('.focus-art, .adv-visual, .cy-incentive-illustration')];
const clamp = value => Math.max(0, Math.min(1, value));

const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-revealed');
      observer.unobserve(entry.target);
    }
  }
}, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
for (const target of revealTargets) {
  target.classList.add('cy-reveal');
  observer.observe(target);
}

let queued = false;
function update() {
  queued = false;
  const reduced = motion.matches;
  const heroRect = hero.getBoundingClientRect();
  const progress = reduced ? 0 : clamp(-heroRect.top / 260);
  cube.style.setProperty('--cube-open', progress.toFixed(3));
  const hold = reduced ? 0 : Math.min(220, Math.max(0, -heroRect.top));
  hero.style.setProperty('--hero-hold', `${hold}px`);
  const routeRect = route.getBoundingClientRect();
  const ride = reduced ? 0.48 : clamp((innerHeight - routeRect.top) / (innerHeight + routeRect.height));
  rider.style.left = `${19 + ride * 56}%`;
  rider.style.top = `${24 + Math.sin(ride * Math.PI * 2) * 13}%`;
  rider.style.rotate = reduced ? '0deg' : `${Math.cos(ride * Math.PI * 2) * 5}deg`;
  for (const art of illustrations) {
    const rect = art.getBoundingClientRect();
    const offset = reduced ? 0 : (clamp((innerHeight - rect.top) / (innerHeight + rect.height)) - 0.5) * 38;
    art.style.translate = `0 ${offset.toFixed(2)}px`;
  }
}
function schedule() {
  if (!queued) { queued = true; requestAnimationFrame(update); }
}
addEventListener('scroll', schedule, { passive: true });
addEventListener('resize', schedule, { passive: true });
motion.addEventListener('change', schedule);
update();
