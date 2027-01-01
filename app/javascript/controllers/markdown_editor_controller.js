import { Controller } from "@hotwired/stimulus"
import { basicSetup } from "codemirror"
import { EditorView } from "@codemirror/view"
import { markdown, markdownLanguage } from "@codemirror/lang-markdown"
import { Checker } from "lib/lde/checker"
import { ldeHighlighting, ldeMarkdown } from "lib/lde/highlight"
import { showMarks, statusText } from "lib/lde/marks"
import { renderMarkdown } from "lib/markdown"
import { loadMathJax, mathJaxReady, releaseMath, typeset } from "lib/mathjax"

export default class extends Controller {
  static targets = ["source", "editor", "preview", "status"]

  connect() {
    this.checker = new Checker(() => this.showResults())
    this.editorTarget.replaceChildren()
    this.view = new EditorView({
      doc: this.sourceTarget.value,
      parent: this.editorTarget,
      extensions: [
        basicSetup,
        markdown({ base: markdownLanguage, extensions: ldeMarkdown }),
        ldeHighlighting,
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ "aria-label": "Markdown source" }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) this.scheduleRender()
        })
      ]
    })
    this.sourceTarget.hidden = true
    this.render()
  }

  disconnect() {
    cancelAnimationFrame(this.frame)
    this.frame = null
    this.view.destroy()
    this.view = null
    this.checker.stop()
    releaseMath(this.previewTarget)
  }

  scheduleRender() {
    this.frame ||= requestAnimationFrame(() => {
      this.frame = null
      this.render()
    })
  }

  async render() {
    if (!this.view) return

    if (!mathJaxReady()) {
      this.renderWithoutMath()
      return
    }

    // Typesetting is asynchronous: run one at a time, then catch up with any newer text.
    this.stale = true
    if (this.rendering) return

    this.rendering = true
    try {
      while (this.stale && this.view) {
        this.stale = false
        await this.renderWithMath()
      }
    } finally {
      this.rendering = false
    }
  }

  renderWithoutMath() {
    const { html, document: ldeDocument } = this.renderSource({ typesetMath: false })
    this.previewTarget.innerHTML = html
    this.previewChanged(ldeDocument)

    if (this.previewTarget.querySelector(".math, .math-pending")) {
      loadMathJax().then((available) => {
        if (available && this.view) this.scheduleRender()
      })
    }
  }

  // Typesets in a hidden copy of the preview and swaps it in, so raw TeX never flashes.
  async renderWithMath() {
    const { html, document: ldeDocument } = this.renderSource({ typesetMath: true })
    const buffer = document.createElement("div")
    buffer.className = `${this.previewTarget.className} invisible absolute inset-x-0 top-0`
    buffer.setAttribute("aria-hidden", "true")
    buffer.innerHTML = html
    this.previewTarget.after(buffer)

    try {
      await typeset(buffer)
    } catch (error) {
      console.error("MathJax failed to typeset the preview", error)
    }

    if (this.view) {
      releaseMath(this.previewTarget)
      this.previewTarget.replaceChildren(...buffer.childNodes)
      this.previewChanged(ldeDocument)
    }
    buffer.remove()
  }

  renderSource(options) {
    return renderMarkdown(this.view.state.doc.toString(), options)
  }

  // The new preview has no marks yet: reuse the last results if they still apply, or check again.
  previewChanged(ldeDocument) {
    this.ldeDocument = ldeDocument
    this.checker.check(ldeDocument.root)
    this.showResults()
  }

  showResults() {
    if (!this.view) return

    showMarks(this.previewTarget, this.checker.state.results)
    this.statusTarget.textContent = statusText(this.checker.state, this.ldeDocument)
  }
}
