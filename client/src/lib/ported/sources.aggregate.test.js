jest.mock("../sailpoint", () => ({ getCredentials: jest.fn() }));
jest.mock("../pluginSdk", () => ({ whenPluginReady: jest.fn() }));
jest.mock("../isc", () => ({
  iscGet: jest.fn(),
  iscPost: jest.fn(async () => ({ id: "task" })),
  iscPatch: jest.fn(),
  iscDelete: jest.fn(),
  iscRaw: jest.fn(async () => ({ data: { id: "task" } })),
  withApiRetry: (fn) => fn(),
  describeError: (e) => String(e?.message || e),
  routeError: (e) => e,
  badRequest: (m) => new Error(m),
}));

const { iscPost, iscRaw } = require("../isc");
const { aggregateSourceAccounts, aggregateSourceEntitlements } = require("./sources");

beforeEach(() => {
  iscPost.mockResolvedValue({ id: "task" });
  iscRaw.mockResolvedValue({ data: { id: "task" } });
});

const csv = (name) => new File(["id,name\n1,a\n"], name, { type: "text/csv" });

test("a chosen accounts file is uploaded as the multipart file part", async () => {
  await aggregateSourceAccounts("src1", true, csv("people.csv"));
  const [method, path, { data }] = iscRaw.mock.calls[0];
  expect([method, path]).toEqual(["post", "/v2026/sources/src1/load-accounts"]);
  expect(data.get("file").name).toBe("people.csv");
  expect(data.get("disableOptimization")).toBe("true");
  expect(iscPost).not.toHaveBeenCalled();
});

test("a chosen entitlements file goes to load-entitlements", async () => {
  await aggregateSourceEntitlements("src1", csv("groups.csv"));
  const [, path, { data }] = iscRaw.mock.calls[0];
  expect(path).toBe("/v2026/sources/src1/load-entitlements");
  expect(data.get("file").name).toBe("groups.csv");
});

test("without a file the connected-source calls are unchanged", async () => {
  await aggregateSourceAccounts("src1", false);
  await aggregateSourceEntitlements("src1");
  expect(iscRaw).not.toHaveBeenCalled();
  expect(iscPost.mock.calls.map((c) => c[0])).toEqual([
    "/v2026/sources/src1/load-accounts",
    "/v2026/entitlements/aggregate/sources/src1",
  ]);
});
