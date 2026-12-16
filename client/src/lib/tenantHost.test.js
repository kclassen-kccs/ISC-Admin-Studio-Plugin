const { rememberTenantApiHost, tenantApiHost, tenantUiHost, isDemoDomainTenant } = require("./tenantHost");

test("a production tenant uses the host ISC handed the plugin, not the demo domain", () => {
  expect(tenantUiHost("enterprise825")).toBe("enterprise825.identitynow-demo.com");
  rememberTenantApiHost("enterprise825", "https://enterprise825.api.identitynow.com/");
  expect(tenantApiHost("enterprise825")).toBe("enterprise825.api.identitynow.com");
  expect(tenantUiHost("enterprise825")).toBe("enterprise825.identitynow.com");
  expect(isDemoDomainTenant("enterprise825")).toBe(false);
});

test("a demo tenant and an unusable API URL keep the default domain", () => {
  rememberTenantApiHost("beta-24905", "https://beta-24905.api.identitynow-demo.com");
  expect(tenantUiHost("beta-24905")).toBe("beta-24905.identitynow-demo.com");
  expect(isDemoDomainTenant("beta-24905")).toBe(true);
  rememberTenantApiHost("acme", "not a url");
  expect(tenantUiHost("acme")).toBe("acme.identitynow-demo.com");
});
