jest.mock("../hooks/useAuth", () => ({ useAuth: () => ({ session: null }) }));

const { luma, readableOn, textOn, normalizeHex } = require("./brandColors");
const { brandColorVars } = require("../hooks/useBrandColors");

test("text on a brand fill is dark on a yellow and white on a navy or black", () => {
  expect(textOn("#FDBA12")).toBe("#111827");
  expect(textOn("#0033a1")).toBe("#ffffff");
  expect(textOn("#000000")).toBe("#ffffff");
  expect(textOn("#66cfff")).toBe("#111827");
});

test("a light brand colour is darkened until it reads as text on white, keeping dark ones as they are", () => {
  const yellow = readableOn("#FDBA12", "light");
  expect(luma(yellow)).toBeLessThanOrEqual(120);
  expect(yellow).not.toBe("#fdba12");
  expect(readableOn("#0074d9", "light")).toBe("#0074d9");
  expect(luma(readableOn("#0033a1", "dark"))).toBeGreaterThanOrEqual(140);
  expect(normalizeHex("abc")).toBe("#aabbcc");
  expect(normalizeHex("nope")).toBeNull();
});

test("enterprise825's branding: yellow buttons with dark text, a black nav band with white text, its own dark-mode colours", () => {
  const vars = brandColorVars({
    action: "#FDBA12", link: "#FDBA12", navigation: "#000000",
    darkAction: "#00aaff", darkLink: "#66cfff", darkNavigation: "#66cfff",
  });
  expect(vars["--brand-action"]).toBe("#fdba12");
  expect(vars["--brand-on-action"]).toBe("#111827");
  expect(luma(vars["--brand-link"])).toBeLessThanOrEqual(120);
  expect(vars["--brand-nav"]).toBe("#000000");
  expect(vars["--brand-on-nav"]).toBe("#ffffff");
  expect(vars["--brand-action-dark"]).toBe("#00aaff");
  expect(vars["--brand-link-dark"]).toBe("#66cfff");
  expect(vars["--brand-on-nav-dark"]).toBe("#111827");
});

test("no branding leaves every variable unset, so the stylesheet's defaults stand", () => {
  expect(Object.values(brandColorVars(null)).every((v) => v === null)).toBe(true);
  const onlyLink = brandColorVars({ link: "#0074d9" });
  expect(onlyLink["--brand-action"]).toBe("#0074d9");
  expect(onlyLink["--brand-on-action"]).toBe("#ffffff");
  expect(onlyLink["--brand-nav"]).toBeNull();
});
