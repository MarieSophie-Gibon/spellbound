/** Vrai si l'élément est dans une liste déroulante ouverte (rendue hors du composant, dans un portail). */
export function isInsideSelectPopup(target: EventTarget | null): boolean {
  return target instanceof Element && !!target.closest("[data-radix-popper-content-wrapper], [data-slot='select-content'], [role='listbox']");
}