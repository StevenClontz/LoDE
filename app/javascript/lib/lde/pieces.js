// Splits the LaTeX made by the engine's lurchToLatex into words, to show as ordinary text, and math, to typeset.
// The engine puts every word in \text{...}; Lurch's own app likewise styles those apart from math.

const TEXT = /^\{?\\text\{([^{}\\]*)\}/
const TOKEN = /^(?:\\[a-zA-Z]+|\\[\s\S]|[\s\S])/
const OPENERS = ["{", "\\left", "\\begin"]
const CLOSERS = ["}", "\\right", "\\end"]

// Reads a \text{...}, or parentheses holding only words and commas, from the start of tex.
// Returns its text and the length of TeX it came from, or null if something else comes first.
function readWords(tex) {
  const match = TEXT.exec(tex)
  if (match) {
    const braced = tex[0] === "{"
    if (!braced) return { text: match[1], length: match[0].length }
    return tex[match[0].length] === "}" ? { text: match[1], length: match[0].length + 1 } : null
  }

  if (!tex.startsWith("\\left(")) return null
  let text = "("
  let position = "\\left(".length
  while (!tex.startsWith("\\right)", position)) {
    if (/[,\s]/.test(tex[position] ?? "")) {
      if (tex[position] === ",") text += ", "
      position += 1
      continue
    }
    const words = readWords(tex.slice(position))
    if (!words) return null
    text += words.text
    position += words.length
  }
  return { text: `${text})`, length: position + "\\right)".length }
}

// Returns an array of { text } and { math } pieces, in order.
export function splitTex(tex) {
  const pieces = []
  let math = ""
  let depth = 0
  let position = 0

  const addText = (text) => {
    const last = pieces.at(-1)
    if (last?.text !== undefined) last.text += text
    else pieces.push({ text })
  }
  const finishMath = () => {
    if (math.trim()) pieces.push({ math: math.trim() })
    math = ""
  }

  while (position < tex.length) {
    // Words in an exponent or subscript, or inside any group, belong to the math around them.
    const words = depth === 0 && !/[\^_]\s*$/.test(math) ? readWords(tex.slice(position)) : null
    if (words) {
      finishMath()
      addText(words.text)
      position += words.length
      continue
    }
    const [token] = TOKEN.exec(tex.slice(position))
    if (OPENERS.includes(token)) depth += 1
    if (CLOSERS.includes(token)) depth -= 1
    math += token
    position += token.length
  }
  finishMath()

  // An empty group stands in for neighboring words, so that operators keep their usual spacing.
  return pieces.map((piece, index) => {
    if (piece.math === undefined) return piece
    const before = index > 0 ? "{}" : ""
    const after = index < pieces.length - 1 ? "{}" : ""
    return { math: before + piece.math + after }
  })
}
