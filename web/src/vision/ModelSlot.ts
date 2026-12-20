import { modelRuns } from './RunQueue'

/**
 * One loaded model per slot for the whole page, reused by every assessment. Loading the models
 * again for each assessment (10 assessments in a row: 28 model sessions) ran tablets out of memory,
 * so the third one failed to load until the page was opened again. Asking the slot for another
 * model (another choice in the model menu) closes the old one, after the runs already waiting: the
 * last screen's loop may still be using it.
 */
export class ModelSlot<T extends { dispose(): void }> {
  private held: { key: string; model: Promise<T> } | null = null

  get(key: string, load: () => Promise<T>): Promise<T> {
    if (this.held?.key === key) return this.held.model
    this.held?.model.then(
      (old) => void modelRuns.run(() => old.dispose()),
      () => {},
    )
    const model = load()
    this.held = { key, model }
    // A failed load is forgotten, so the next assessment tries again.
    model.catch(() => {
      if (this.held?.model === model) this.held = null
    })
    return model
  }
}
