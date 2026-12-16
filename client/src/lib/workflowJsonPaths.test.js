import {
  formDataPaths,
  formInputPaths,
  getIdentityPaths,
  jsonPathSuggestions,
  stepsAvailableTo,
} from "./workflowJsonPaths";

const identitySchema = {
  properties: {
    id: { type: "string" },
    displayName: { type: "string" },
    managerRef: { type: "object", properties: { id: { type: "string" }, name: { type: "string" } } },
    attributes: { type: "object", properties: { email: { type: "string" }, department: { type: "string" } } },
  },
};

test("get identity paths include output fields and tenant attributes", () => {
  const paths = getIdentityPaths("getIdentity", identitySchema, ["email", "workerType"]);
  expect(paths).toContain("$.getIdentity.id");
  expect(paths).toContain("$.getIdentity.displayName");
  expect(paths).toContain("$.getIdentity.managerRef.id");
  expect(paths).toContain("$.getIdentity.attributes.email");
  expect(paths).toContain("$.getIdentity.attributes.department");
  expect(paths).toContain("$.getIdentity.attributes.workerType");
});

test("form variables are the form inputs and the submitted field keys", () => {
  expect(formInputPaths([{ id: "formEmployeeName" }, { id: " " }, {}])).toEqual(["$.form.input.formEmployeeName"]);
  expect(formDataPaths("askUser", [
    { elementType: "SECTION", config: { formElements: [{ elementType: "TEXT", key: "accountName" }] } },
    { elementType: "TOGGLE", key: "approvalDecision" },
  ])).toEqual([
    "$.askUser.formData.accountName",
    "$.askUser.formData.approvalDecision",
  ]);
});

test("suggestions follow the steps that can reach this one", () => {
  const workflow = {
    definition: {
      start: "Get Identity",
      steps: {
        "Get Identity": { actionId: "sp:get-identity", nextStep: "Ask" },
        Ask: {
          actionId: "sp:interactive-form",
          attributes: { formDefinitionId: "form-1" },
          nextStep: "Tell",
        },
        Tell: { actionId: "sp:interactive-message", nextStep: "Later" },
        Later: { actionId: "sp:get-identity" },
      },
    },
  };
  const formsById = {
    "form-1": {
      formInput: [{ id: "username" }],
      formElements: [{ elementType: "TEXT", key: "justification" }],
    },
  };
  const paths = jsonPathSuggestions(workflow, "Tell", {
    getIdentitySchema: identitySchema,
    identityAttributeNames: ["workerType"],
    formsById,
  });
  expect(paths).toContain("$.getIdentity.attributes.workerType");
  expect(paths).toContain("$.form.input.username");
  expect(paths).toContain("$.ask.formData.justification");
  expect(paths).not.toContain("$.later.attributes.email");
  expect(stepsAvailableTo(workflow, "Get Identity")).toEqual([]);
});

test("a form chosen by an expression is not given invented fields", () => {
  const workflow = {
    definition: {
      start: "Ask",
      steps: {
        Ask: { actionId: "sp:interactive-form", attributes: { formDefinitionId: "$.trigger.formId" }, nextStep: "Tell" },
        Tell: { actionId: "sp:interactive-message" },
      },
    },
  };
  const paths = jsonPathSuggestions(workflow, "Tell", { formsById: { "$.trigger.formId": { formInput: [{ id: "nope" }] } } });
  expect(paths).not.toContain("$.form.input.nope");
  expect(paths).toContain("$.form.input.");
});
