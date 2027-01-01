// CodeMirror support for the syntax in lib/lde/syntax: colors expressions, and environments with their contents.
import { defaultHighlightStyle, syntaxHighlighting } from "@codemirror/language"
import { StateField } from "@codemirror/state"
import { Decoration, EditorView } from "@codemirror/view"
import { Tag, tagHighlighter } from "@lezer/highlight"
import { EXPRESSION, environmentLines } from "lib/lde/syntax"
import { DISPLAY_MATH, INLINE_MATH } from "lib/math"

const expressionTag = Tag.define()

const rest = (context, position) => context.slice(position, context.end)
const PERCENT = "%".charCodeAt(0)
const DOLLAR = "$".charCodeAt(0)

// For the extensions option of markdown() from @codemirror/lang-markdown.
export const ldeMarkdown = {
  defineNodes: [{ name: "LdeExpression", style: expressionTag }, { name: "Math" }],
  parseInline: [
    {
      name: "LdeExpression",
      parse(context, next, position) {
        if (next !== PERCENT) return -1
        // As in the preview, "50%, or 60%" is prose.
        if (position > context.offset && /\d/.test(context.slice(position - 1, position))) return -1

        const match = EXPRESSION.exec(rest(context, position))
        return match ? context.addElement(context.elt("LdeExpression", position, position + match[0].length)) : -1
      }
    },
    {
      // Not colored, but keeps "%", "_" and "*" in math from being read as other syntax.
      name: "Math",
      parse(context, next, position) {
        if (next !== DOLLAR) return -1

        const text = rest(context, position)
        const match = DISPLAY_MATH.exec(text) || INLINE_MATH.exec(text)
        return match ? context.addElement(context.elt("Math", position, position + match[0].length)) : -1
      }
    }
  ],
  // Indented contents of environments are not code, and the grammar cannot tell where environments are.
  remove: ["IndentedCode"]
}

const contents = Decoration.line({ class: "cm-lde-environment" })
const marker = Decoration.line({ class: "cm-lde-environment cm-lde-marker" })

function decorateEnvironments({ doc }) {
  const decorations = []
  environmentLines(doc.toJSON()).forEach((kind, index) => {
    if (kind) decorations.push((kind === "marker" ? marker : contents).range(doc.line(index + 1).from))
  })
  return Decoration.set(decorations)
}

const environments = StateField.define({
  create: decorateEnvironments,
  update: (value, transaction) => (transaction.docChanged ? decorateEnvironments(transaction.state) : value),
  provide: (field) => EditorView.decorations.from(field)
})

export const ldeHighlighting = [
  environments,
  syntaxHighlighting(tagHighlighter([{ tag: expressionTag, class: "cm-lde-expression" }])),
  // basicSetup's own style is only a fallback, which the line above would switch off.
  syntaxHighlighting(defaultHighlightStyle)
]
