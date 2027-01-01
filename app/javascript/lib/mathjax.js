// MathJax fetches fonts and extensions relative to this URL as needed, so it is not vendored.
const URL = "https://cdn.jsdelivr.net/npm/mathjax@4.1.3/tex-chtml.js"
const INTEGRITY = "sha384-IgpmJyK7IVIVd18E1Ubslp9a1s6/6VBt9aJFbpzNIJPPMaxwEV7OxR/xY0hHbSck"

let loading
let ready = false

export const mathJaxReady = () => ready

// Loads MathJax once. Resolves to whether it is available.
export function loadMathJax() {
  loading ||= new Promise((resolve, reject) => {
    window.MathJax = {
      loader: { load: ["ui/safe"] },
      tex: {
        inlineMath: [["\\(", "\\)"]],
        displayMath: [["\\[", "\\]"]]
      },
      // Words inside formulas use the font of the text around them
      chtml: { mtextInheritFont: true },
      startup: { typeset: false }
    }

    const script = document.createElement("script")
    script.src = URL
    script.integrity = INTEGRITY
    script.crossOrigin = "anonymous"
    script.onload = () => window.MathJax.startup.promise.then(resolve, reject)
    script.onerror = () => reject(new Error(`Could not load ${URL}`))
    document.head.append(script)
  }).then(
    () => (ready = true),
    (error) => {
      console.warn("MathJax is unavailable, so math is shown as TeX.", error)
      return false
    }
  )

  return loading
}

// Typesets the .math elements inside element, which must be in the document to be measured.
export async function typeset(element) {
  const math = [...element.querySelectorAll(".math")]
  if (math.length === 0) return

  // The whole document is re-rendered each time, so forget earlier \label and \tag names.
  window.MathJax.texReset()
  await window.MathJax.typesetPromise(math)
}

export function releaseMath(element) {
  if (ready) window.MathJax.typesetClear([element])
}
