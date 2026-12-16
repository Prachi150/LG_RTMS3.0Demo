import { RefObject, useLayoutEffect } from "react";

// Root size range the page is fitted in: below MIN text gets hard to read (the page scrolls instead);
// above the width cap text looks oversized next to the layout, however much height is free.
const MIN_ROOT_PX = 9;
const MAX_ROOT_PX = 17;
const MAX_ROOT_PER_WIDTH = 0.0108; // 1366px wide → 14.8px, 1536 → 16.6px

// Keeps a page on one screen and fills it (without cutting short any data-fit-text label): everything is sized in rem, so the root font size is set to the
// largest size at which the content still fits the window (no vertical or horizontal scroll). Short
// content grows to use the free height; tall content shrinks. Re-fits when the window or the content
// changes size; restores the CSS size when switched off.
export function useFitToScreen(active: boolean, content: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const html = document.documentElement;
    if (!active) {
      html.style.removeProperty("font-size");
      return;
    }

    const set = (px: number) => (html.style.fontSize = `${px}px`);
    const fitsPage = () => html.scrollHeight <= window.innerHeight && html.scrollWidth <= window.innerWidth;
    // labels marked data-fit-text (KPI card names) must not be cut short by growing the text
    // and rows marked data-fit-line (filter bars) must stay on one line
    const oneLine = (el: HTMLElement) => el.offsetHeight <= Math.max(0, ...[...el.children].map((c) => (c as HTMLElement).offsetHeight)) + 4;
    const labelsWhole = () =>
      [...document.querySelectorAll<HTMLElement>("[data-fit-text]")].every((el) => el.scrollHeight <= el.clientHeight + 1) &&
      [...document.querySelectorAll<HTMLElement>("[data-fit-line]")].every(oneLine);
    // largest root size at which the page fits
    const fit = () => {
      let lo = MIN_ROOT_PX;
      let hi = Math.max(MIN_ROOT_PX, Math.min(MAX_ROOT_PX, window.innerWidth * MAX_ROOT_PER_WIDTH));
      set(hi);
      if (!fitsPage()) {
        set(lo);
        if (!fitsPage()) return lo; // too tall even at the smallest size: stay there and let the page scroll
        // largest size whose page fits (height grows with the text, so this is a clean search)
        while (hi - lo > 0.1) {
          const mid = (lo + hi) / 2;
          set(mid);
          if (fitsPage()) lo = mid;
          else hi = mid;
        }
        hi = Math.floor(lo * 10) / 10;
      }
      // then step down until no label is cut (wrapping is not monotonic, so this is a short linear walk)
      for (let px = hi; px >= MIN_ROOT_PX; px = Math.round((px - 0.25) * 100) / 100) {
        set(px);
        if (labelsWhole() && fitsPage()) return px;
      }
      set(MIN_ROOT_PX);
      return MIN_ROOT_PX;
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
