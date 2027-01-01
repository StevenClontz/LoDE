// Markdown syntax for the Lurch Deductive Engine (LDE):
//
//   %x+y=0%                    an expression
//   %%theorem ... %%           an environment, with each marker on its own line
//
import { lurchToLatex, lurchToPutdown } from "lde/parser"
import { escapeHtml } from "lib/html"
import { splitTex } from "lib/lde/pieces"

// The worker maps these names to the engine's own types.
const ENVIRONMENTS = [
  "theorem", "lemma", "corollary", "proof", "subproof", "rule", "axiom", "definition", "premise", "recall"
]

// Like "$", "%" must hug its content. Backslash pairs are skipped so "\%" can appear inside.
export const EXPRESSION = /^%(?![\s%])((?:\\.|[^%\\\n])+?)(?<!\s)%/
const OPEN = /^[ \t]*%%([A-Za-z][\w-]*)[ \t]*$/
const CLOSE = /^[ \t]*%%[ \t]*$/
const FENCE = /^[ \t]*(?:(?:[-*+>]|\d+[.)])[ \t]+)*(`{3,}(?=[^`]*$)|~{3,})/

// In Lurch notation, braces are sets. Environments come from %% markers instead.
const PARSER_OPTIONS = { enableSets: true }

// --- Finding environments ---

// Labels each line "open" or "close" if it is an environment marker outside a code fence.
function markLines(lines) {
  let fence = null

  return lines.map((line) => {
    if (fence) {
      const closing = line.trim()
      if (closing.length >= fence.length && closing === fence[0].repeat(closing.length)) fence = null
      return null
    }
    fence = FENCE.exec(line)?.[1] ?? null
    if (fence) return null
    if (OPEN.test(line)) return "open"
    return CLOSE.test(line) ? "close" : null
  })
}

// Labels each line "marker" or "contents" if it belongs to an environment, and null otherwise.
export function environmentLines(lines) {
  let depth = 0

  return markLines(lines).map((mark) => {
    if (mark === "open") depth += 1
    const inside = depth > 0
    if (mark === "close" && inside) depth -= 1
    if (!inside) return null
    return mark ? "marker" : "contents"
  })
}

// Puts blank lines around environments, so that a preceding list or paragraph cannot absorb their markers.
export function separateEnvironments(source) {
  const lines = source.replace(/\r\n?/g, "\n").split("\n")
  const marks = markLines(lines)
  let depth = 0

  return lines.flatMap((line, index) => {
    if (marks[index] === "open") {
      depth += 1
      return ["", line]
    }
    if (marks[index] === "close" && depth > 0) {
      depth -= 1
      return [line, ""]
    }
    return [line]
  }).join("\n")
}

// Removes the indentation shared by all lines, counting a tab as up to four spaces.
function dedent(lines) {
  const expanded = lines.map((line) =>
    line.replace(/^[ \t]+/, (indent) => {
      let width = 0
      for (const character of indent) width += character === "\t" ? 4 - (width % 4) : 1
      return " ".repeat(width)
    })
  )
  const widths = expanded.filter((line) => line.trim()).map((line) => line.search(/\S/))
  const shared = widths.length ? Math.min(...widths) : 0
  return expanded.map((line) => line.slice(shared))
}

let environmentDepth = 0

const environment = {
  name: "ldeEnvironment",
  level: "block",
  tokenizer(src) {
    const firstLine = src.slice(0, (src.indexOf("\n") + 1 || src.length + 1) - 1)
    const open = OPEN.exec(firstLine)
    if (!open) return

    const lines = src.split("\n")
    const marks = markLines(lines)
    let depth = 0
    let end = lines.length
    for (let index = 0; index < lines.length; index++) {
      if (marks[index] === "open") depth += 1
      if (marks[index] === "close") depth -= 1
      if (depth === 0) {
        end = index
        break
      }
    }
    const closed = end < lines.length
    const raw = lines.slice(0, end + 1).join("\n") + (end + 1 < lines.length ? "\n" : "")

    environmentDepth += 1
    try {
      const tokens = this.lexer.blockTokens(dedent(lines.slice(1, end)).join("\n"), [])
      return { type: "ldeEnvironment", raw, environment: open[1].toLowerCase(), closed, tokens }
    } finally {
      environmentDepth -= 1
    }
  },
  renderer({ environment: name, closed, tokens }) {
    const known = ENVIRONMENTS.includes(name)
    const notes = []
    if (!known) notes.push(`Unknown environment, so its contents are not checked. Use one of: ${ENVIRONMENTS.join(", ")}.`)
    if (!closed) notes.push("Not closed yet: add a line with %% at the end.")

    const { id, html } = builder.environment(name, known, () => this.parser.parse(tokens))
    const noteHtml = notes.map((note) => `<div class="lde-note">${escapeHtml(note)}</div>`).join("")
    return `<div class="lde-environment${known ? "" : " lde-unknown"}" id="${id}">` +
      `<div class="lde-label">${escapeHtml(name)}</div>${noteHtml}${html}</div>\n`
  }
}

// --- Expressions ---

const parsed = new Map()

function parseExpression(source) {
  if (!parsed.has(source)) {
    if (parsed.size > 2000) parsed.clear()
    parsed.set(source, parseUncached(source))
  }
  return parsed.get(source)
}

function parseUncached(source) {
  try {
    return {
      putdown: lurchToPutdown(source, PARSER_OPTIONS),
      // The engine forces some words to black, but expressions have their own color.
      pieces: splitTex(lurchToLatex(source, PARSER_OPTIONS).replaceAll("\\textcolor{black}", ""))
    }
  } catch (error) {
    return { error: error.message }
  }
}

// Until math can be typeset, an expression containing any is shown as typed.
function renderPieces(pieces, source) {
  if (!builder.typesetMath && pieces.some((piece) => piece.math !== undefined)) {
    return `<span class="math-pending">${escapeHtml(source)}</span>`
  }
  return pieces.map(({ text, math }) =>
    math === undefined ? escapeHtml(text) : `<span class="math">\\(${escapeHtml(math)}\\)</span>`
  ).join("")
}

const expression = {
  name: "ldeExpression",
  level: "inline",
  start: (src) => src.indexOf("%"),
  tokenizer(src, tokens) {
    // "50%, or 60%" is prose: a "%" right after a digit does not open an expression.
    const previous = tokens.at(-1)
    if (previous?.type === "text" && /\d$/.test(previous.raw)) return

    const match = EXPRESSION.exec(src)
    if (match) return { type: "ldeExpression", raw: match[0], source: match[1].replaceAll("\\%", "%") }
  },
  renderer({ source }) {
    const { putdown, pieces, error } = parseExpression(source)
    const id = builder.expression(source, putdown)

    if (error) {
      return `<span class="lde-expression lde-syntax-error" id="${id}" title="${escapeHtml(error)}">` +
        `${escapeHtml(source)}<span class="sr-only"> (syntax error: ${escapeHtml(error)})</span></span>`
    }
    return `<span class="lde-expression" id="${id}">${renderPieces(pieces, source)}</span>`
  }
}

export const ldeExtension = {
  extensions: [environment, expression],
  tokenizer: {
    // Contents of environments may be indented, so there indentation never means code.
    // For marked, undefined means "not code here" and false means "use the default rule".
    code: () => (environmentDepth > 0 ? undefined : false)
  }
}

// --- Collecting the document ---

// Collects environments and expressions while marked renders them, which happens in reading order.
class DocumentBuilder {
  constructor({ typesetMath }) {
    this.typesetMath = typesetMath
    this.root = { id: "lde-0", children: [] }
    this.current = this.root
    this.count = 0
    this.syntaxErrors = 0
  }

  environment(name, known, renderContents) {
    const parent = this.current
    const node = { id: this.nextId(), environment: name, children: [] }
    if (known) parent.children.push(node)

    this.current = node
    try {
      return { id: node.id, html: renderContents() }
    } finally {
      this.current = parent
    }
  }

  expression(source, putdown) {
    const id = this.nextId()
    if (putdown === undefined) this.syntaxErrors += 1
    else this.current.children.push({ id, source, putdown })
    return id
  }

  nextId() {
    return `lde-${++this.count}`
  }
}

let builder = null

// Runs render, which must use ldeExtension, and returns its result with the LDE document it contains.
export function buildDocument(options, render) {
  builder = new DocumentBuilder(options)
  try {
    const result = render()
    return { result, document: { root: builder.root, syntaxErrors: builder.syntaxErrors } }
  } finally {
    builder = null
  }
}
