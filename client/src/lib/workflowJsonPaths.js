// JSONPath choices for a workflow step. Get Identity attributes come from the
// action's output schema plus the tenant identity-attribute list. Form inputs
// are $.form.input.<id>. Submitted answers are $.<step>.formData.<key>.

export function camelStepRef(name) {
  const joined = String(name || "").split(/[^A-Za-z0-9]+/).filter(Boolean)
    .map((word, index) => (index === 0 ? word : word[0].toUpperCase() + word.slice(1))).join("");
  return joined ? joined[0].toLowerCase() + joined.slice(1) : "";
}

function addEdge(incoming, to, from) {
  if (!to || !from) return;
  if (!incoming.has(to)) incoming.set(to, []);
  incoming.get(to).push(from);
}

// Steps whose output this step can read: anything that can reach it. The
// start step has none. A step with no incoming link falls back to the other
// steps so a partially linked definition still offers their fields.
export function stepsAvailableTo(workflow, stepName) {
  const steps = workflow?.definition?.steps || {};
  const incoming = new Map();
  for (const [name, step] of Object.entries(steps)) {
    addEdge(incoming, step?.nextStep, name);
    addEdge(incoming, step?.defaultStep, name);
    for (const choice of step?.choiceList || []) addEdge(incoming, choice?.nextStep, name);
  }
  const ancestors = new Set();
  const queue = [...(incoming.get(stepName) || [])];
  while (queue.length) {
    const name = queue.pop();
    if (!name || name === stepName || ancestors.has(name) || !steps[name]) continue;
    ancestors.add(name);
    for (const previous of incoming.get(name) || []) queue.push(previous);
  }
  if (ancestors.size === 0 && stepName && stepName !== workflow?.definition?.start) {
    return Object.keys(steps).filter((name) => name !== stepName);
  }
  return [...ancestors];
}

function schemaPaths(prefix, spec, depth = 0) {
  if (spec?.type === "object" && spec.properties && depth < 3) {
    return Object.entries(spec.properties).flatMap(([name, child]) => schemaPaths(`${prefix}.${name}`, child, depth + 1));
  }
  return [prefix];
}

export function getIdentityPaths(stepRef, outputSchema, identityAttributeNames) {
  if (!stepRef) return [];
  const properties = outputSchema?.properties || {};
  const paths = [];
  for (const [name, spec] of Object.entries(properties)) {
    if (name === "attributes") continue;
    paths.push(...schemaPaths(`$.${stepRef}.${name}`, spec));
  }
  const names = new Set(
    (identityAttributeNames || []).map((name) => String(name || "").trim()).filter(Boolean)
  );
  for (const name of Object.keys(properties.attributes?.properties || {})) names.add(name);
  for (const name of names) paths.push(`$.${stepRef}.attributes.${name}`);
  return paths;
}

export function formInputPaths(formInput) {
  return (formInput || [])
    .map((input) => input?.id)
    .filter((id) => typeof id === "string" && id.trim())
    .map((id) => `$.form.input.${id.trim()}`);
}

function elementKeys(elements, out = []) {
  for (const element of elements || []) {
    if (typeof element?.key === "string" && element.key.trim()) out.push(element.key.trim());
    elementKeys(element?.config?.formElements, out);
  }
  return out;
}

export function formDataPaths(stepRef, formElements) {
  if (!stepRef) return [];
  return elementKeys(formElements).map((key) => `$.${stepRef}.formData.${key}`);
}

function sortPaths(paths) {
  return [...new Set(paths.filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true }));
}

const FORM_ACTIONS = new Set(["sp:interactive-form", "sp:forms"]);

export function jsonPathSuggestions(workflow, stepName, {
  getIdentitySchema,
  identityAttributeNames,
  formsById,
} = {}) {
  const steps = workflow?.definition?.steps || {};
  const paths = ["$.trigger.", "$.secrets.", "$.form.input."];
  for (const name of Object.keys(steps)) {
    const ref = camelStepRef(name);
    if (ref) paths.push(`$.${ref}.`);
  }
  for (const name of stepsAvailableTo(workflow, stepName)) {
    const step = steps[name];
    const ref = camelStepRef(name);
    if (!step || !ref) continue;
    if (step.actionId === "sp:get-identity") {
      paths.push(...getIdentityPaths(ref, getIdentitySchema, identityAttributeNames));
    }
    if (FORM_ACTIONS.has(step.actionId)) {
      const formId = step.attributes?.formDefinitionId;
      const form = typeof formId === "string" && !formId.startsWith("$") ? formsById?.[formId] : null;
      if (!form) continue;
      paths.push(...formInputPaths(form.formInput));
      paths.push(...formDataPaths(ref, form.formElements));
    }
  }
  return sortPaths(paths);
}
