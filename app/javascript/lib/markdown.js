import { Marked } from "marked"
import DOMPurify from "dompurify"

// Math is tokenized before Markdown sees it, so "_", "*" and "\\" in TeX are not treated as formatting.
// "$" must hug its content and not be followed by a digit, so "$5 and $10" stays text.
// Inline math cannot contain a backtick, so a stray "$" never pairs with one inside a code span.
const INLINE_MATH = /^\$(?![\s$])((?:\\[\s\S]|[^\\$`])+?)(?<!\s)\$(?!\d)/
const DISPLAY_MATH = /^\$\$((?:(?!\$\$|\n[ \t]*\n)[\s\S])+)\$\$/
const DISPLAY_MATH_BLOCK = /^ {0,3}\$\$((?:(?!\$\$|\n[ \t]*\n)[\s\S])+)\$\$[ \t]*(?:\n+|$)/

const escapeHtml = (text) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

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

const purifier = DOMPurify(window)

// Following a link in the same tab would discard the unsaved text.
purifier.addHook("afterSanitizeAttributes", (node) => {
  if (node.nodeName === "A" && node.hasAttribute("href")) {
    node.setAttribute("target", "_blank")
    node.setAttribute("rel", "noopener noreferrer")
  }
})

export function renderMarkdown(source) {
  return purifier.sanitize(marked.parse(source), {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "form"],
    FORBID_ATTR: ["style"],
    // data-controller, data-turbo etc. would otherwise activate behavior in the page
    ALLOW_DATA_ATTR: false
  })
}
