/**
 * Where a saved transform is still referenced.
 *
 * Identity profile mappings and source create-profile fields store a saved
 * transform as { type: "reference", attributes: { id: "<transform name>" } }
 * (verified on beta-24905: Human Resources maps cloudLifecycleState through
 * reference id "ToLower"). The reference can sit anywhere in the transform
 * tree, including under another operation's input. Inline accountAttribute
 * mappings are copies, not uses of a saved transform.
 *
 * GET /v2026/identity-profiles includes identityAttributeConfig.attributeTransforms.
 * A source's create profile is the provisioning policy whose usageType is CREATE
 * (GET /v2026/sources/{id}/provisioning-policies).
 */
import { fetchAllPaged, iscGet } from "./isc";

export function referenceNames(node, found = new Set()) {
  if (!node || typeof node !== "object") return found;
  if (Array.isArray(node)) {
    for (const item of node) referenceNames(item, found);
    return found;
  }
  if (node.type === "reference") {
    const id = node.attributes?.id;
    if (id != null && String(id) !== "") found.add(String(id));
  }
  for (const value of Object.values(node)) {
    if (value && typeof value === "object") referenceNames(value, found);
  }
  return found;
}

function refersTo(names, transform) {
  return names.has(transform.name) || (transform.id && names.has(transform.id));
}

function place(transform, kind, where, detail) {
  return { id: transform.id, name: transform.name, kind, where, detail: detail || "" };
}

export function collectUsages(transforms, { profiles = [], createPolicies = [] } = {}) {
  const hits = [];
  const seen = new Set();
  const add = (hit) => {
    const key = `${hit.id}|${hit.kind}|${hit.where}|${hit.detail}`;
    if (seen.has(key)) return;
    seen.add(key);
    hits.push(hit);
  };

  for (const profile of profiles) {
    for (const mapping of profile.identityAttributeConfig?.attributeTransforms || []) {
      const names = referenceNames(mapping.transformDefinition);
      for (const transform of transforms) {
        if (refersTo(names, transform)) {
          add(place(transform, "Identity profile", profile.name, mapping.identityAttributeName));
        }
      }
    }
  }

  for (const { sourceName, policy } of createPolicies) {
    if (policy?.usageType !== "CREATE") continue;
    for (const field of policy.fields || []) {
      const names = referenceNames(field.transform);
      for (const transform of transforms) {
        if (refersTo(names, transform)) {
          add(place(transform, "Create profile", sourceName, field.name));
        }
      }
    }
  }

  return hits;
}

async function mapPool(items, limit, fn) {
  const queue = [...items];
  const workers = Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length) await fn(queue.shift());
  });
  await Promise.all(workers);
}

export async function findTransformUsages(transforms) {
  const profiles = await fetchAllPaged("/v2026/identity-profiles", { sorters: "name" });
  const sources = await fetchAllPaged("/v2026/sources", { sorters: "name" });
  const createPolicies = [];
  const unread = [];

  await mapPool(sources, 5, async (source) => {
    try {
      const policies = await iscGet(`/v2026/sources/${source.id}/provisioning-policies`);
      const create = (Array.isArray(policies) ? policies : []).find((p) => p.usageType === "CREATE");
      if (create) createPolicies.push({ sourceName: source.name, policy: create });
    } catch (err) {
      if (err?.response?.status === 404) return;
      unread.push(source.name || source.id);
    }
  });

  return { hits: collectUsages(transforms, { profiles, createPolicies }), unread };
}

// Other saved transforms that point at this one by reference id (its name).
export function usagesInOtherTransforms(subject, transforms) {
  const hits = [];
  for (const other of transforms || []) {
    if (!other || other.id === subject.id) continue;
    if (!refersTo(referenceNames(other), subject)) continue;
    hits.push(place(subject, "Transform", other.name, other.type || ""));
  }
  return hits;
}

// Identity profiles, source create profiles, and other transforms.
export async function loadTransformUtilization(transform) {
  const [{ hits, unread }, saved] = await Promise.all([
    findTransformUsages([transform]),
    fetchAllPaged("/v2026/transforms", { sorters: "name" }),
  ]);
  return { hits: [...hits, ...usagesInOtherTransforms(transform, saved)], unread };
}

function apiMessage(err) {
  return err?.response?.data?.messages?.[0]?.text || err?.response?.data?.error || err?.message || "Request failed";
}

function reasonText(hit) {
  return `${hit.kind} "${hit.where}"${hit.detail ? ` · ${hit.detail}` : ""}`;
}

/**
 * Deletes only transforms that are not internal and not referenced.
 * If any source's create profile could not be read, nothing is deleted.
 */
export async function removeUnusedTransforms(transforms, deps = {}) {
  const list = (transforms || []).filter((t) => t?.id);
  const find = deps.findTransformUsages || findTransformUsages;
  const remove = deps.deleteTransform || (await import("./sailpoint")).deleteTransform;
  const { hits, unread } = await find(list);

  if (unread.length) {
    const error = new Error(
      `Couldn't check create profiles for ${unread.join(", ")}. Nothing was deleted.`
    );
    error.unread = unread;
    throw error;
  }

  const usedIds = new Set(hits.map((h) => h.id));
  const blocked = list
    .filter((t) => t.internal || usedIds.has(t.id))
    .map((t) => ({
      id: t.id,
      name: t.name,
      reasons: [
        ...(t.internal ? ["Internal transform"] : []),
        ...hits.filter((h) => h.id === t.id).map(reasonText),
      ],
    }));
  const deletable = list.filter((t) => !t.internal && !usedIds.has(t.id));
  const deleted = [];
  const failed = [];

  for (const transform of deletable) {
    try {
      await remove(transform.id);
      deleted.push({ id: transform.id, name: transform.name });
    } catch (err) {
      failed.push({ id: transform.id, name: transform.name, error: apiMessage(err) });
    }
  }

  return { deleted, blocked, failed };
}
