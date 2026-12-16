import { collectUsages, referenceNames, removeUnusedTransforms, usagesInOtherTransforms } from "./transformUsage";

const toLower = { id: "t-lower", name: "ToLower" };
const email = { id: "t-email", name: "FormatGCPEmail" };
const unused = { id: "t-free", name: "Unused" };

test("reference names include nested references and skip inline account attributes", () => {
  const names = referenceNames({
    type: "reference",
    attributes: {
      id: "ToLower",
      input: {
        type: "accountAttribute",
        attributes: { attributeName: "lc_state", sourceName: "HR" },
      },
    },
  });
  expect([...names]).toEqual(["ToLower"]);
});

test("identity profile and create profile usages are reported by name", () => {
  const hits = collectUsages([toLower, email, unused], {
    profiles: [
      {
        name: "Human Resources",
        identityAttributeConfig: {
          attributeTransforms: [
            {
              identityAttributeName: "cloudLifecycleState",
              transformDefinition: {
                type: "reference",
                attributes: {
                  id: "ToLower",
                  input: { type: "accountAttribute", attributes: { attributeName: "lc_state" } },
                },
              },
            },
            {
              identityAttributeName: "uid",
              transformDefinition: { type: "accountAttribute", attributes: { attributeName: "userid" } },
            },
          ],
        },
      },
    ],
    createPolicies: [
      {
        sourceName: "HR",
        policy: {
          usageType: "CREATE",
          fields: [
            { name: "mail", transform: { type: "reference", attributes: { id: "FormatGCPEmail" } } },
            { name: "uid", transform: { type: "identityAttribute", attributes: { name: "uid" } } },
          ],
        },
      },
      {
        sourceName: "HR",
        policy: { usageType: "UPDATE", fields: [{ name: "mail", transform: { type: "reference", attributes: { id: "Unused" } } }] },
      },
    ],
  });

  expect(hits).toEqual([
    { id: "t-lower", name: "ToLower", kind: "Identity profile", where: "Human Resources", detail: "cloudLifecycleState" },
    { id: "t-email", name: "FormatGCPEmail", kind: "Create profile", where: "HR", detail: "mail" },
  ]);
});

test("a transform used twice on the same attribute is listed once", () => {
  const hits = collectUsages([toLower], {
    profiles: [
      {
        name: "Human Resources",
        identityAttributeConfig: {
          attributeTransforms: [
            {
              identityAttributeName: "endDate",
              transformDefinition: {
                type: "concat",
                attributes: {
                  values: [
                    { type: "reference", attributes: { id: "ToLower" } },
                    { type: "reference", attributes: { id: "ToLower" } },
                  ],
                },
              },
            },
          ],
        },
      },
    ],
  });
  expect(hits).toHaveLength(1);
});

test("another transform that references this one is a use", () => {
  const hits = usagesInOtherTransforms(toLower, [
    toLower,
    { id: "t-wrap", name: "Wrapped", type: "concat", attributes: { values: [{ type: "reference", attributes: { id: "ToLower" } }] } },
    { id: "t-other", name: "Plain", type: "static", attributes: { value: "ToLower" } },
  ]);
  expect(hits).toEqual([
    { id: "t-lower", name: "ToLower", kind: "Transform", where: "Wrapped", detail: "concat" },
  ]);
});

test("in-use and internal transforms are not deleted", async () => {
  const removed = [];
  const result = await removeUnusedTransforms(
    [toLower, unused, { id: "t-int", name: "BuiltIn", internal: true }],
    {
      findTransformUsages: async () => ({
        hits: [{ id: "t-lower", name: "ToLower", kind: "Identity profile", where: "Human Resources", detail: "cloudLifecycleState" }],
        unread: [],
      }),
      deleteTransform: async (id) => {
        removed.push(id);
      },
    }
  );
  expect(removed).toEqual(["t-free"]);
  expect(result.deleted.map((t) => t.name)).toEqual(["Unused"]);
  expect(result.blocked.map((t) => t.name)).toEqual(["ToLower", "BuiltIn"]);
  expect(result.blocked[0].reasons).toEqual(['Identity profile "Human Resources" · cloudLifecycleState']);
  expect(result.blocked[1].reasons).toEqual(["Internal transform"]);
});

test("nothing is deleted when a create profile could not be checked", async () => {
  const removed = [];
  await expect(
    removeUnusedTransforms([unused], {
      findTransformUsages: async () => ({ hits: [], unread: ["Broken Source"] }),
      deleteTransform: async (id) => removed.push(id),
    })
  ).rejects.toThrow(/Broken Source/);
  expect(removed).toEqual([]);
});
