// Runs the Lurch Deductive Engine (LDE) off the main thread.
//
// Receives { version, engineUrl, root } and replies { version, results } or { version, error }.
// results maps the ids of expressions and environments to arrays of { status, message }.
//
// How documents are built and results collected follows Lurch's own validation-worker.js and shells.js.

const ENVIRONMENT_TYPES = {
  theorem: ["Theorem"],
  lemma: ["Theorem"],
  corollary: ["Theorem"],
  proof: ["Proof"],
  subproof: [],
  rule: ["given", "Rule"],
  axiom: ["given", "Rule"],
  definition: ["given", "Rule"],
  premise: ["given"],
  recall: ["BIH"]
}

const STATUSES = { valid: "valid", indeterminate: "unjustified" }

self.addEventListener("message", async ({ data: { version, engineUrl, root } }) => {
  try {
    const { default: LDE } = await import(engineUrl)
    self.postMessage({ version, results: check(LDE, root) })
  } catch (error) {
    console.error("LDE check failed", error)
    self.postMessage({ version, error: error.message })
  }
})

function check(LDE, root) {
  const results = {}
  const add = (id, entries) => (results[id] ||= []).push(...entries)

  const document = buildEnvironment(LDE, root, add)
  LDE.validate(document)
  collectResults(LDE, document, null, add)
  return results
}

function buildEnvironment(LDE, { id, environment, children }, add) {
  const result = LDE.LogicConcept.fromPutdown("{ }")[0]
  result.setID(id)

  for (const child of children) {
    if (child.children) {
      result.pushChild(buildEnvironment(LDE, child, add))
      continue
    }
    try {
      for (const concept of LDE.LogicConcept.fromPutdown(child.putdown)) {
        concept.setID(child.id)
        result.pushChild(concept)
      }
    } catch (error) {
      add(child.id, [{ status: "error", message: `The engine could not read this: ${error.message}` }])
    }
  }

  for (const type of ENVIRONMENT_TYPES[environment] || []) result.makeIntoA(type)
  return result
}

// Results for concepts the engine made from a piece of the document go to the nearest piece with an id.
function collectResults(LDE, concept, ancestorId, add) {
  // The engine's own copies (instantiated rules etc.) share ids with the originals, so skip them.
  const isGenerated = (concept.isA("LDE CI") && concept.rule !== concept) || concept.userRule || concept.bodyOf
  if (isGenerated) return

  const id = concept.ID() || ancestorId
  for (const child of concept.children()) collectResults(LDE, child, id, add)

  const entries = resultsFor(LDE, concept)
  if (entries.length) add(id, entries)
}

function resultsFor(LDE, concept) {
  const entries = []
  const scope = LDE.Scoping.scopeErrors(concept) || {}
  const names = (key) => scope[key].join(", ")
  const error = (message) => entries.push({ status: "error", message })

  if (scope.selfreferential) error(`This alias mentions itself: ${names("selfreferential")}`)
  if (scope.captured) error(`This alias cannot be used where its variable is bound: ${names("captured")}`)
  if (scope.misused) error(`This alias is used incorrectly: ${names("misused")}`)
  if (scope.unaliased) error(`This alias has no valid definition: ${names("unaliased")}`)
  if (scope.unnecessary) error(`This declaration is unnecessary: ${names("unnecessary")}`)
  if (scope.unsupported) error(`This kind of declaration is not supported: ${names("unsupported")}`)
  if (scope.redeclared) error(`Already in use: ${names("redeclared")}`)
  if (scope.undeclared) error(`Not declared: ${names("undeclared")}`)

  for (const [type, { result }] of Object.entries(concept.getAttribute("validation results") || {})) {
    entries.push(describe(result, type))
  }

  const propositional = LDE.Validation.result(concept)
  if (propositional) {
    if (propositional.reason === "preemie") {
      // The logic works only if the Let declarations around it are disregarded.
      entries.push({ status: "unjustified", message: "Not justified, because of how a Let variable is used" })
    } else {
      entries.push(describe(propositional.result))
    }
  }
  return entries
}

function describe(result, type) {
  const by = type ? ` (${type})` : ""
  const messages = {
    valid: `Justified${by}`,
    indeterminate: `Not justified by what comes before it${by}`,
    invalid: `Incorrect${by}`,
    inapplicable: `The engine cannot check this${by}`
  }
  return { status: STATUSES[result] || "error", message: messages[result] || `${result}${by}` }
}
