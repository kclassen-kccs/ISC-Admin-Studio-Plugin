jest.mock("../sailpoint", () => ({ getCredentials: jest.fn() }));
jest.mock("../pluginSdk", () => ({ whenPluginReady: jest.fn() }));
jest.mock("../isc", () => ({
  iscGet: jest.fn(),
  iscPost: jest.fn(),
  withApiRetry: (fn) => fn(),
  routeError: (e) => e,
  badRequest: (m) => new Error(m),
}));
jest.mock("../store", () => ({ recordStore: () => ({ get: async () => null, put: async () => {} }) }));

const { iscPost } = require("../isc");
const { searchAllIdentities, scoreSchemaAttributes } = require("./schemaAnalysis");
const { identityAttributeList } = require("./roleShared");

const doc = (i, attributes) => ({ id: `id${String(i).padStart(3, "0")}`, displayName: `Person ${i}`, attributes });

test("identities keep every single-valued attribute the tenant has, not just five", async () => {
  iscPost.mockResolvedValueOnce([
    doc(1, { company: "Acme", catdivno: "D10", title: "Engineer", cloudLifecycleState: "active", tags: ["a", "b"], blank: "", none: null }),
  ]);
  const [idn] = await searchAllIdentities({ pageSize: 250 });
  expect(idn.status).toBe("active");
  expect(idn.attributes).toEqual([
    { key: "company", value: "Acme" },
    { key: "catdivno", value: "D10" },
    { key: "title", value: "Engineer" },
    { key: "cloudLifecycleState", value: "active" },
  ]);
});

test("identityAttributeList leaves out empty, multi-valued and object attributes", () => {
  expect(identityAttributeList({ a: "x", n: 3, b: true, e: "", z: null, arr: ["x"], obj: { id: 1 } }))
    .toEqual([{ key: "a", value: "x" }, { key: "n", value: 3 }, { key: "b", value: true }]);
  expect(identityAttributeList(undefined)).toEqual([]);
});

test("custom attributes are scored; status, date, name and near-unique ones aren't", () => {
  const identities = Array.from({ length: 30 }, (_, i) => ({
    attributes: identityAttributeList({
      company: ["Acme", "Globex", "Initech"][i % 3],
      catjobfamily: ["Eng", "Sales"][i % 2],
      catsectname: ["North", "South", "East"][i % 3],
      catEffdt: i < 20 ? "2024-01-01" : "2025-06-15",
      startDate: `${i % 2 ? 3 : 4}/1/2020`,
      cloudLifecycleState: i % 5 ? "active" : "prehire",
      firstname: ["Ann", "Bob", "Cy"][i % 3],
      legalFirstName: ["Ann", "Bob"][i % 2],
      middleInitial: ["A", "B"][i % 2],
      uid: `u${i}`,
    }),
  }));
  const keys = scoreSchemaAttributes(identities).map((c) => c.key);
  expect(keys).toEqual(expect.arrayContaining(["company", "catjobfamily", "catsectname"]));
  for (const k of ["catEffdt", "startDate", "cloudLifecycleState", "firstname", "legalFirstName", "middleInitial", "uid"]) {
    expect(keys).not.toContain(k);
  }
});
