import { RefObject, useLayoutEffect } from "react";

// Smallest root size the dashboard shrinks to; below this text gets hard to read, so the page scrolls instead.
const MIN_ROOT_PX = 9;

// Keeps a page on one screen: everything is sized in rem, so when the content is taller than the window the
// root font size is lowered just enough for it to fit (on top of the CSS size, which already follows the
// window). Re-fits when the window or the content changes size; restores the CSS size when switched off.
export function useFitToScreen(active: boolean, content: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const html = document.documentElement;
    if (!active) {
      html.style.removeProperty("font-size");
      return;
    }

    const fit = () => {
      html.style.removeProperty("font-size"); // start from the CSS size for this window
      // a few passes: px-sized parts (chart axes, borders) don't shrink with rem, so one ratio can fall short
      for (let i = 0; i < 4; i++) {
        const view = window.innerHeight;
        const height = html.scrollHeight;
        if (height <= view) return;
        const current = parseFloat(getComputedStyle(html).fontSize);
        const next = Math.max(MIN_ROOT_PX, Math.floor(current * (view / height) * 100) / 100);
        if (next >= current) return;
        html.style.fontSize = `${next}px`;
      }
    };

    fit();
    let frame = 0;
    const refit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };
    window.addEventListener("resize", refit);
    // content growing or shrinking (data loaded, filters, banners); fitting itself ends at the same size,
    // so it does not trigger another round
    const observer = new ResizeObserver(refit);
    if (content.current) observer.observe(content.current);
    document.fonts?.ready.then(refit);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", refit);
      observer.disconnect();
      html.style.removeProperty("font-size");
    };
  }, [active, content]);
}
