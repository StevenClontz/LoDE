import { Marked } from "marked"
import DOMPurify from "dompurify"
import { escapeHtml } from "lib/html"
import { buildDocument, ldeExtension, separateEnvironments } from "lib/lde/syntax"
import { DISPLAY_MATH, INLINE_MATH } from "lib/math"

// Math is tokenized before Markdown sees it, so "_", "*" and "\\" in TeX are not treated as formatting.
const DISPLAY_MATH_BLOCK = /^ {0,3}\$\$((?:(?!\$\$|\n[ \t]*\n)[\s\S])+)\$\$[ \t]*(?:\n+|$)/


const inlineMath = {
  name: "inlineMath",
  level: "inline",
  start: (src) => src.indexOf("$"),
  tokenizer(src) {
    const display = DISPLAY_MATH.exec(src)
    const match = display || INLINE_MATH.exec(src)
    if (match) return { type: "inlineMath", raw: match[0], tex: match[1], display: Boolean(display) }
  },
  renderer: ({ tex, display }) =>
    display
      ? `<span class="math">\\[${escapeHtml(tex)}\\]</span>`
      : `<span class="math">\\(${escapeHtml(tex)}\\)</span>`
}

const blockMath = {
  name: "blockMath",
  level: "block",
  start: (src) => src.match(/^ {0,3}\$\$/m)?.index,
  tokenizer(src) {
    const match = DISPLAY_MATH_BLOCK.exec(src)
    if (match) return { type: "blockMath", raw: match[0], tex: match[1] }
  },
  renderer: ({ tex }) => `<div class="math">\\[${escapeHtml(tex)}\\]</div>\n`
}

const marked = new Marked({ gfm: true })
marked.use({ extensions: [blockMath, inlineMath] })
marked.use(ldeExtension)

const purifier = DOMPurify(window)

// Following a link in the same tab would discard the unsaved text.
purifier.addHook("afterSanitizeAttributes", (node) => {
  if (node.nodeName === "A" && node.hasAttribute("href")) {
    node.setAttribute("target", "_blank")
    node.setAttribute("rel", "noopener noreferrer")
  }
})

// Returns the preview's HTML, and the LDE document made of its environments and expressions.
// Without typesetMath, LDE expressions containing math are shown as typed rather than as TeX.
export function renderMarkdown(source, { typesetMath = true } = {}) {
  const { result, document } = buildDocument({ typesetMath }, () => marked.parse(separateEnvironments(source)))

  const html = purifier.sanitize(result, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "form"],
    FORBID_ATTR: ["style"],
    // data-controller, data-turbo etc. would otherwise activate behavior in the page
    ALLOW_DATA_ATTR: false
  })

  return { html, document }
}
