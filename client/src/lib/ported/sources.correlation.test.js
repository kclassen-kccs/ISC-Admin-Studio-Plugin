jest.mock("../sailpoint", () => ({ getCredentials: jest.fn() }));
jest.mock("../pluginSdk", () => ({ whenPluginReady: jest.fn() }));
jest.mock("../isc", () => ({
  iscGet: jest.fn(),
  iscPost: jest.fn(),
  iscPatch: jest.fn(),
  iscPut: jest.fn(),
  iscDelete: jest.fn(),
  iscRaw: jest.fn(),
  withApiRetry: (fn) => fn(),
  describeError: (e) => String(e?.message || e),
  routeError: (e) => e,
  badRequest: (m) => new Error(m),
}));

const { iscPut } = require("../isc");
const { updateSourceCorrelationConfig } = require("./sources");

beforeEach(() => {
  iscPut.mockImplementation(async (_path, body) => body);
});

test("a source with no config gets ISC's default name and full assignment rows", async () => {
  await updateSourceCorrelationConfig("src1", {
    id: null,
    name: null,
    attributeAssignments: [{ value: "mail", property: "email" }],
  });
  const [path, body] = iscPut.mock.calls[0];
  expect(path).toBe("/v2026/sources/src1/correlation-config");
  expect(body).toEqual({
    id: null,
    name: "src1 Account Correlation Config",
    attributeAssignments: [
      { complex: false, operation: "EQ", ignoreCase: false, matchMode: null, filterString: null, value: "mail", property: "email", sequence: 1 },
    ],
  });
});

test("existing rows keep their settings and are renumbered in order", async () => {
  await updateSourceCorrelationConfig("src1", {
    id: "cfg",
    name: "Existing",
    attributeAssignments: [
      { value: "uid", property: "uid", ignoreCase: true, sequence: 7 },
      { value: "mail", property: "email", sequence: 2 },
    ],
  });
  const [, body] = iscPut.mock.calls[0];
  expect(body.id).toBe("cfg");
  expect(body.name).toBe("Existing");
  expect(body.attributeAssignments.map((a) => [a.value, a.ignoreCase, a.sequence])).toEqual([
    ["uid", true, 1],
    ["mail", false, 2],
  ]);
});
