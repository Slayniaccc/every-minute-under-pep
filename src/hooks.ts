import { useLayoutEffect, type RefObject } from "react";

/** Calls draw with the element's width at first, and when its width, the theme or the font changes. */
export function useRedraw(ref: RefObject<HTMLElement | null>, draw: (width: number) => void): void {
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    let mounted = true;
    const redraw = () => {
      if (mounted && element.clientWidth) draw(element.clientWidth);
    };

    const size = new ResizeObserver(redraw); // also reports the first size, before the page is painted
    size.observe(element);
    const dark = matchMedia("(prefers-color-scheme: dark)");
    dark.addEventListener("change", redraw);
    // Drawing on a canvas doesn't make the browser fetch a font, so ask for it. The fallback font is fine if it fails.
    document.fonts.load('700 17px "Barlow Semi Condensed"').then(redraw, () => {});

    return () => {
      mounted = false;
      size.disconnect();
      dark.removeEventListener("change", redraw);
    };
  }, [ref, draw]);
}
