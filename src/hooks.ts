import { useLayoutEffect, type RefObject } from "react";

/** Calls draw with the element's width at first, and when its width, the theme, the font or the screen's sharpness changes. */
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
    // Zooming, or moving to a sharper screen, needs more or fewer pixels. The query only knows the ratio it was
    // made for, so each change needs a new one.
    let sharpness: MediaQueryList;
    const watchSharpness = () => {
      sharpness = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
      sharpness.addEventListener("change", onSharpness, { once: true });
    };
    const onSharpness = () => { watchSharpness(); redraw(); };
    watchSharpness();
    // Drawing on a canvas doesn't make the browser fetch a font, so ask for it. The fallback font is fine if it fails.
    const font = '700 17px "Barlow Semi Condensed"';
    if (!document.fonts.check(font)) document.fonts.load(font).then(redraw, () => {});

    return () => {
      mounted = false;
      size.disconnect();
      dark.removeEventListener("change", redraw);
      sharpness.removeEventListener("change", onSharpness);
    };
  }, [ref, draw]);
}
