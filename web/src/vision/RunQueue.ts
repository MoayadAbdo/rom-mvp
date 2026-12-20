/** Runs jobs one at a time, in the order asked. A failed job doesn't stop the ones after it. */
export class RunQueue {
  private last: Promise<unknown> = Promise.resolve()

  run<T>(job: () => T | Promise<T>): Promise<T> {
    const result = this.last.then(job)
    this.last = result.catch(() => undefined)
    return result
  }
}

/**
 * Every model run on the page, one at a time. The ONNX engine can't run two at once: the second
 * fails with "Session already started" and breaks the first ("Session mismatch"), and one visit hung
 * at 100% CPU after that. The next joint's camera screen starts its loop while the last screen's
 * run is still going, so its runs wait here.
 */
export const modelRuns = new RunQueue()
