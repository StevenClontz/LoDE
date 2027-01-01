// Shows check results in the preview and sums them up in words.

const MARKS = { valid: "✓", unjustified: "?", error: "✗" }

// The worst status decides the mark, and only its messages are shown.
function summarize(entries) {
  const status = ["error", "unjustified", "valid"].find((name) => entries.some((entry) => entry.status === name))
  const messages = entries.filter((entry) => entry.status === status).map((entry) => entry.message)
  return { status, message: [...new Set(messages)].join(". ") }
}

export function showMarks(preview, results) {
  preview.querySelectorAll(".lde-mark").forEach((mark) => mark.remove())

  for (const [id, entries] of Object.entries(results)) {
    const element = preview.querySelector(`#${CSS.escape(id)}`)
    if (!element) continue

    const { status, message } = summarize(entries)
    const mark = document.createElement("span")
    mark.className = `lde-mark lde-${status}`
    mark.textContent = MARKS[status]
    mark.title = message
    mark.setAttribute("role", "img")
    mark.setAttribute("aria-label", message)
    const label = element.matches(".lde-environment") && element.querySelector(":scope > .lde-label")
    ;(label || element).append(mark)
  }
}

export function statusText({ status, results }, { root, syntaxErrors }) {
  if (status === "checking") return "Checking…"
  if (status === "unavailable") return "Checker unavailable"
  if (status === "failed") return "This document could not be checked"

  const counts = { valid: 0, unjustified: 0, error: syntaxErrors }
  for (const id of expressionIds(root)) {
    if (results[id]) counts[summarize(results[id]).status] += 1
  }
  const parts = []
  if (counts.error) parts.push(`${counts.error} ${counts.error === 1 ? "error" : "errors"}`)
  if (counts.unjustified) parts.push(`${counts.unjustified} not justified`)
  if (counts.valid) parts.push(`${counts.valid} justified`)
  return parts.join(", ")
}

function expressionIds({ id, children }) {
  return children ? children.flatMap(expressionIds) : [id]
}
