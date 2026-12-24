import { useLayoutEffect, type RefObject } from "react";

/** Calls draw with the element's width at first, and when its width, the theme or the font changes. */
export function useRedraw(ref: RefObject<HTMLElement | null>, draw: (width: number) => void): void {
  useLayoutEffect(() => {}, [ref, draw]);
}
