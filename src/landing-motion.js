import { useEffect, useState } from 'react';

const clamp = value => Math.max(0, Math.min(1, value));

export function useLandingMotion(root) {
  useEffect(() => {
    const page = root.current;
    const hero = page.querySelector('.landing-hero');
    const reading = page.querySelector('.welcome-reading');
    const words = reading.querySelectorAll('[data-word]').length;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let observer;

    function draw() {
      frame = 0;
      const heroBox = hero.getBoundingClientRect();
      const readingBox = reading.getBoundingClientRect();
      const heroProgress = clamp((72 - heroBox.top) / heroBox.height);
      const readProgress = clamp((innerHeight * .87 - readingBox.top) / (readingBox.height + innerHeight * .27));
      hero.style.setProperty('--hero-progress', heroProgress.toFixed(4));
      reading.style.setProperty('--read-progress', (readProgress * words).toFixed(3));
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function stop() {
      observer?.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
      frame = 0;
      delete page.dataset.motion;
    }
    function start() {
      stop();
      if (reduced.matches) return;
      page.dataset.motion = 'on';
      window.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('resize', schedule);
      if ('IntersectionObserver' in window) {
        observer = new IntersectionObserver(entries => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            entry.target.dataset.entered = 'true';
            observer.unobserve(entry.target);
          }
        }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
        page.querySelectorAll('[data-reveal]:not([data-entered])').forEach(node => observer.observe(node));
      }
      draw();
    }
    start();
    reduced.addEventListener('change', start);
    return () => {
      stop();
      reduced.removeEventListener('change', start);
    };
  }, [root]);
}

export function useScrollChapter(steps) {
  const [chapter, setChapter] = useState(0);
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const desktop = matchMedia('(min-width: 901px) and (min-height: 640px)');
    const observer = new IntersectionObserver(entries => {
      if (!desktop.matches) return;
      for (const entry of entries) {
        if (entry.isIntersecting) setChapter(Number(entry.target.dataset.step));
      }
    }, { rootMargin: '-42% 0px -43% 0px' });
    steps.current.querySelectorAll('[data-step]').forEach(step => observer.observe(step));
    return () => observer.disconnect();
  }, [steps]);
  return [chapter, setChapter];
}
