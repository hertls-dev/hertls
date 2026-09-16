import { useEffect } from 'react';

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

/**
 * Lightweight cinematic chapter motion for Hertls.
 *
 * The page remains native-scroll-first: this hook never intercepts wheel/touch input,
 * never pins the editing workbench, and never changes application state. It only writes
 * CSS custom properties to the four top-level workflow scenes and marks a scene as entered
 * once. This keeps Locate/scrollIntoView, keyboard navigation, sticky toolbars, and long
 * data tables predictable while still giving the workflow a restrained sense of depth.
 *
 * V8 also reacts if the user changes the OS reduced-motion preference while the app is open
 * and recomputes scene progress after disclosures/tables change height.
 */
export function useCinematicScroll(): void {
  useEffect(() => {
    const scenes = Array.from(document.querySelectorAll<HTMLElement>('[data-cinematic-scene]'));
    if (scenes.length === 0) return;

    const root = document.documentElement;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let stopMotion: (() => void) | null = null;

    const resetSceneStyles = () => {
      root.classList.remove('cinematic-scroll-ready');
      scenes.forEach((scene) => {
        scene.classList.remove('step-section--entered');
        scene.style.removeProperty('--scene-progress');
        scene.style.removeProperty('--scene-rule-scale');
        scene.style.removeProperty('--scene-parallax-y');
        scene.style.removeProperty('--scene-intro-y');
      });
    };

    const startMotion = () => {
      const coarsePointer = window.matchMedia('(pointer: coarse)');
      const narrowViewport = window.matchMedia('(max-width: 900px)');

      // When motion is enabled mid-session, keep chapters already reached visible instead of
      // briefly hiding them until IntersectionObserver gets its first callback.
      const revealCutoff = window.innerHeight * 0.9;
      scenes.forEach((scene) => {
        if (scene.getBoundingClientRect().top < revealCutoff) scene.classList.add('step-section--entered');
      });
      root.classList.add('cinematic-scroll-ready');

      // `threshold` is a fraction of the scene's own area, so a chapter taller than ~11 viewports
      // can never reach 8% visibility — it would stay hidden for good, which is the one failure
      // this layer must not have. Watching threshold 0 as well and accepting a scene once a
      // quarter-viewport of it is on screen keeps the "don't fire on a sliver" intent for short
      // chapters without letting a tall one get stuck.
      const revealObserver = new IntersectionObserver(
        (entries, observer) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const enoughOfIt =
              entry.intersectionRatio >= 0.08 ||
              entry.intersectionRect.height >= window.innerHeight * 0.25;
            if (!enoughOfIt) return;
            (entry.target as HTMLElement).classList.add('step-section--entered');
            observer.unobserve(entry.target);
          });
        },
        { rootMargin: '0px 0px -12% 0px', threshold: [0, 0.08] }
      );

      scenes.forEach((scene) => {
        if (!scene.classList.contains('step-section--entered')) revealObserver.observe(scene);
      });

      let raf = 0;
      const update = () => {
        raf = 0;
        const viewportHeight = Math.max(window.innerHeight, 1);
        const simplified = coarsePointer.matches || narrowViewport.matches;

        scenes.forEach((scene) => {
          const rect = scene.getBoundingClientRect();
          // Skip scenes well outside the viewport; their previous CSS values are harmless.
          if (rect.bottom < -viewportHeight || rect.top > viewportHeight * 2) return;

          const travel = viewportHeight + Math.max(rect.height, 1);
          const progress = clamp((viewportHeight - rect.top) / travel);
          const center = rect.top + rect.height / 2;
          const centerOffset = clamp((center - viewportHeight / 2) / viewportHeight, -1, 1);

          // Keep depth deliberately small. On touch/narrow layouts the parallax layer is disabled,
          // leaving only the one-time section entrance so the workbench remains responsive.
          const parallaxPx = simplified ? 0 : centerOffset * -18;
          const introPx = simplified ? 0 : centerOffset * -5;

          scene.style.setProperty('--scene-progress', progress.toFixed(4));
          scene.style.setProperty('--scene-rule-scale', (0.28 + progress * 0.72).toFixed(4));
          scene.style.setProperty('--scene-parallax-y', `${parallaxPx.toFixed(2)}px`);
          scene.style.setProperty('--scene-intro-y', `${introPx.toFixed(2)}px`);
        });
      };

      const scheduleUpdate = () => {
        if (raf) return;
        raf = window.requestAnimationFrame(update);
      };

      const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleUpdate);
      scenes.forEach((scene) => resizeObserver?.observe(scene));

      update();
      window.addEventListener('scroll', scheduleUpdate, { passive: true });
      window.addEventListener('resize', scheduleUpdate, { passive: true });
      coarsePointer.addEventListener('change', scheduleUpdate);
      narrowViewport.addEventListener('change', scheduleUpdate);

      return () => {
        revealObserver.disconnect();
        resizeObserver?.disconnect();
        if (raf) window.cancelAnimationFrame(raf);
        window.removeEventListener('scroll', scheduleUpdate);
        window.removeEventListener('resize', scheduleUpdate);
        coarsePointer.removeEventListener('change', scheduleUpdate);
        narrowViewport.removeEventListener('change', scheduleUpdate);
      };
    };

    const syncMotionPreference = () => {
      stopMotion?.();
      stopMotion = null;
      resetSceneStyles();
      if (!reduceMotion.matches) stopMotion = startMotion();
    };

    syncMotionPreference();
    reduceMotion.addEventListener('change', syncMotionPreference);

    return () => {
      reduceMotion.removeEventListener('change', syncMotionPreference);
      stopMotion?.();
      resetSceneStyles();
    };
  }, []);
}
