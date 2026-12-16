jest.mock("../sailpoint", () => ({ getCredentials: jest.fn() }));
jest.mock("../pluginSdk", () => ({ whenPluginReady: jest.fn() }));
jest.mock("../isc", () => ({
  iscGet: jest.fn(),
  iscPost: jest.fn(),
  iscPatch: jest.fn(),
  withApiRetry: (fn) => fn(),
  describeError: (e) => String(e?.message || e),
  routeError: (e) => e,
  badRequest: (m) => new Error(m),
}));
jest.mock("../store", () => ({ recordStore: () => ({ get: async () => null, put: async () => {}, list: async () => [] }) }));

const { iscGet, iscPost } = require("../isc");
const { collectBoundaryCombos } = require("./segmentScans");

const doc = (i, attributes) => ({ id: `id${String(i).padStart(4, "0")}`, attributes });

test("every boundary value on any identity becomes a combination, read from Search rather than public-identities", async () => {
  const first = Array.from({ length: 250 }, (_, i) => doc(i, { catdivno: i < 200 ? "100" : "110" }));
  const second = [doc(250, { catdivno: 190 }), doc(251, { catdivno: "" }), doc(252, { catdivno: "Unknown" }), doc(253, {})];
  iscPost.mockResolvedValueOnce(first).mockResolvedValueOnce(second);

  const combos = await collectBoundaryCombos(["catdivno"]);

  expect(iscGet).not.toHaveBeenCalled();
  expect(iscPost.mock.calls[0][1]).toMatchObject({ indices: ["identities"], queryResultFilter: { includes: ["id", "attributes"] } });
  expect(iscPost.mock.calls[1][1].searchAfter).toEqual(["id0249"]);
  expect(combos).toEqual([
    { values: ["100"], memberCount: 200 },
    { values: ["110"], memberCount: 50 },
    { values: ["190"], memberCount: 1 },
  ]);
});
