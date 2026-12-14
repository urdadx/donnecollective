// Stops the page behind an overlay from scrolling. `overflow: hidden` alone isn't enough on
// iPhone: when the keyboard opens, Safari still scrolls the page underneath, and the text cursor
// in a field inside a fixed panel is then drawn in the wrong place. Pinning the body with
// `position: fixed` stops that; the scroll position is put back on unlock.
export function lockScroll(): () => void {
  const { body } = document;
  const scrollY = window.scrollY;
  const previous = {
    position: body.style.position,
    top: body.style.top,
    width: body.style.width,
    overflow: body.style.overflow,
  };
  body.style.position = "fixed";
  body.style.top = `-${scrollY}px`;
  body.style.width = "100%";
  body.style.overflow = "hidden";

  return () => {
    Object.assign(body.style, previous);
    window.scrollTo({ top: scrollY, behavior: "instant" });
  };
}
