import { Controller } from "@hotwired/stimulus"
import { basicSetup } from "codemirror"
import { EditorView } from "@codemirror/view"
import { markdown, markdownLanguage } from "@codemirror/lang-markdown"
import { renderMarkdown } from "lib/markdown"
import { loadMathJax, mathJaxReady, releaseMath, typeset } from "lib/mathjax"

export default class extends Controller {
  static targets = ["source", "editor", "preview"]

  connect() {
    this.editorTarget.replaceChildren()
    this.view = new EditorView({
      doc: this.sourceTarget.value,
      parent: this.editorTarget,
      extensions: [
        basicSetup,
        markdown({ base: markdownLanguage }),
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
    this.previewTarget.innerHTML = this.html

    if (this.previewTarget.querySelector(".math")) {
      loadMathJax().then((available) => {
        if (available && this.view) this.scheduleRender()
      })
    }
  }

  // Typesets in a hidden copy of the preview and swaps it in, so raw TeX never flashes.
  async renderWithMath() {
    const buffer = document.createElement("div")
    buffer.className = `${this.previewTarget.className} invisible absolute inset-x-0 top-0`
    buffer.setAttribute("aria-hidden", "true")
    buffer.innerHTML = this.html
    this.previewTarget.after(buffer)

    try {
      await typeset(buffer)
    } catch (error) {
      console.error("MathJax failed to typeset the preview", error)
    }

    if (this.view) {
      releaseMath(this.previewTarget)
      this.previewTarget.replaceChildren(...buffer.childNodes)
    }
    buffer.remove()
  }

  get html() {
    return renderMarkdown(this.view.state.doc.toString())
  }
}
