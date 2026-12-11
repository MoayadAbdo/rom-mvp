/** What a click on a list row lands on: enough of an element to ask whether it sits inside a control. */
export interface ClickTarget {
  closest(selector: string): unknown
}

/** Controls inside a row keep their own click: the name link, the More menu, buttons and fields. */
export const ROW_CONTROLS = 'a, button, input, select, textarea, label, summary, [role="menu"], [role="menuitem"]'

/**
 * A click anywhere on a patient row opens the patient, except on a control inside it, when text is
 * being selected, or with a modifier key or another button (those belong to the browser).
 */
export function rowClickOpens(target: ClickTarget, selectedText: string, e: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }): boolean {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false
  if (selectedText.trim() !== '') return false
  return !target.closest(ROW_CONTROLS)
}
