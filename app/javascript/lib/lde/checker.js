// Checks LDE documents in a background worker, always working toward the newest one.

const DELAY = 300
// A check still running after this long is abandoned when a newer document is waiting.
const PATIENCE = 10_000

export class Checker {
  // onChange(state) receives { status: "checking" | "done" | "failed" | "unavailable", results }.
  constructor(onChange) {
    this.onChange = onChange
    this.version = 0
    this.state = { status: "done", results: {} }
  }

  // Requests a check of the document, unless it is the one already checked or being checked.
  check(root) {
    const key = JSON.stringify(root)
    if (key === this.key) return

    this.key = key
    this.version += 1
    clearTimeout(this.timer)
    if (root.children.length === 0) {
      this.pending = null
      this.update({ status: "done", results: {} })
      return
    }

    this.update({ status: "checking", results: {} })
    this.pending = { version: this.version, root }
    this.timer = setTimeout(() => this.send(), DELAY)
  }

  stop() {
    clearTimeout(this.timer)
    this.discardWorker()
  }

  send() {
    if (!this.pending) return

    if (this.startedAt) {
      const remaining = this.startedAt + PATIENCE - performance.now()
      if (remaining > 0) {
        clearTimeout(this.timer)
        this.timer = setTimeout(() => this.send(), remaining)
        return
      }
      this.discardWorker()
    }

    this.worker ||= this.createWorker()
    this.startedAt = performance.now()
    this.worker.postMessage({ ...this.pending, engineUrl: import.meta.resolve("lde/engine") })
    this.pending = null
  }

  createWorker() {
    const worker = new Worker(import.meta.resolve("workers/lde_worker"), { type: "module" })
    worker.addEventListener("message", ({ data }) => this.receive(data))
    worker.addEventListener("error", (event) => {
      console.error("The LDE worker failed", event.message)
      this.discardWorker()
      this.update({ status: "unavailable", results: {} })
    })
    return worker
  }

  discardWorker() {
    this.worker?.terminate()
    this.worker = null
    this.startedAt = null
  }

  receive({ version, results, error }) {
    this.startedAt = null
    if (version === this.version) {
      this.update(error ? { status: "failed", results: {} } : { status: "done", results })
    } else {
      // Newer text arrived during this check. If its delay has already passed, check it now.
      clearTimeout(this.timer)
      this.send()
    }
  }

  update(state) {
    this.state = state
    this.onChange(state)
  }
}
