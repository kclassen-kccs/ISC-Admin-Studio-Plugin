import {
  assemble,
  beginVariable,
  outlineTransform,
  chooseOptionals,
  chooseValueKind,
  completeBoolean,
  completeNumber,
  completeSelect,
  completeTable,
  completeText,
  confirmRefresh,
  currentFrame,
  editListItem,
  finishList,
  finishVariables,
  initialWizard,
  operationGroups,
  sortedOperations,
  pickFieldSource,
  pickIdentity,
  pickOperation,
  pickSchemaAttribute,
  restartPrompts,
  pickValueSource,
  skipOptionals,
  startVariableName,
  submitAccountOpts,
  submitLiteral,
  submitName,
  variableNameError,
  beginOutlineEdit,
  removeOutlineTransform,
  previewWizard,
  wizardFromTransform,
} from "./transformGuide";

function named(name) {
  return submitName(initialWizard(), name);
}

test("concatenation walks literal, identity attribute, and application attribute", () => {
  let wizard = named("Display Name");
  wizard = pickOperation(wizard, "concat");
  wizard = chooseValueKind(wizard, "identity");
  wizard = pickIdentity(wizard, "firstname");
  wizard = chooseValueKind(wizard, "literal");
  wizard = submitLiteral(wizard, " ");
  wizard = chooseValueKind(wizard, "application");
  expect(currentFrame(wizard).prompt.stage).toBe("source");
  wizard = pickValueSource(wizard, { id: "src-1", name: "HR Source" });
  expect(currentFrame(wizard).prompt.stage).toBe("attr");
  wizard = pickSchemaAttribute(wizard, "lastname");
  wizard = submitAccountOpts(wizard, null);
  expect(currentFrame(wizard).prompt.items).toHaveLength(3);
  expect(currentFrame(wizard).phase).toBe("prompt");

  wizard = finishList(wizard);
  expect(currentFrame(wizard).phase).toBe("refresh");
  wizard = confirmRefresh(wizard, false);

  expect(assemble(currentFrame(wizard))).toEqual({
    name: "Display Name",
    type: "concat",
    attributes: {
      values: [
        { type: "identityAttribute", attributes: { name: "firstname" } },
        " ",
        { type: "accountAttribute", attributes: { sourceName: "HR Source", attributeName: "lastname" } },
      ],
    },
  });
});

test("a nested transform is unnamed and can be placed inside a concatenation", () => {
  let wizard = named("Email Local");
  wizard = pickOperation(wizard, "concat");
  wizard = chooseValueKind(wizard, "transform");
  expect(wizard.frames).toHaveLength(2);
  expect(currentFrame(wizard).includeName).toBe(false);

  wizard = pickOperation(wizard, "lower");
  expect(currentFrame(wizard).phase).toBe("optionals");
  wizard = skipOptionals(wizard);

  expect(wizard.frames).toHaveLength(1);
  expect(currentFrame(wizard).prompt.items).toEqual([
    { type: "lower", attributes: {} },
  ]);

  wizard = chooseValueKind(wizard, "literal");
  wizard = submitLiteral(wizard, "x");
  wizard = finishList(wizard);
  wizard = confirmRefresh(wizard, false);

  expect(assemble(currentFrame(wizard))).toEqual({
    name: "Email Local",
    type: "concat",
    attributes: {
      values: [
        { type: "lower", attributes: {} },
        "x",
      ],
    },
  });
});

test("concatenation refuses to finish before two values", () => {
  let wizard = named("Too Short");
  wizard = pickOperation(wizard, "concat");
  wizard = chooseValueKind(wizard, "literal");
  wizard = submitLiteral(wizard, "only one");
  const stuck = finishList(wizard);
  expect(currentFrame(stuck).phase).toBe("prompt");
  expect(currentFrame(stuck).prompt.items).toHaveLength(1);
});

test("lookup stores the table and a default", () => {
  let wizard = named("Region");
  wizard = pickOperation(wizard, "lookup");
  wizard = completeTable(wizard, {
    rows: [{ key: "512", value: "Austin" }, { key: " ", value: "" }, { key: "214", value: "Dallas" }],
    defaultValue: "Unknown",
  });
  expect(currentFrame(wizard).phase).toBe("optionals");
  wizard = skipOptionals(wizard);
  wizard = confirmRefresh(wizard, false);
  expect(assemble(currentFrame(wizard))).toEqual({
    name: "Region",
    type: "lookup",
    attributes: {
      table: { "512": "Austin", "214": "Dallas", default: "Unknown" },
    },
  });
});

test("date compare accepts now and an operator", () => {
  let wizard = named("Lifecycle");
  wizard = pickOperation(wizard, "dateCompare");
  wizard = chooseValueKind(wizard, "now");
  wizard = chooseValueKind(wizard, "literal");
  wizard = submitLiteral(wizard, "2020-01-01T00:00:00.000Z");
  wizard = completeSelect(wizard, "GT");
  wizard = chooseValueKind(wizard, "literal");
  wizard = submitLiteral(wizard, "active");
  wizard = chooseValueKind(wizard, "literal");
  wizard = submitLiteral(wizard, "terminated");
  expect(currentFrame(wizard).phase).toBe("refresh");
  wizard = confirmRefresh(wizard, true);
  expect(assemble(currentFrame(wizard))).toEqual({
    name: "Lifecycle",
    type: "dateCompare",
    requiresPeriodicRefresh: true,
    attributes: {
      firstDate: "now",
      secondDate: "2020-01-01T00:00:00.000Z",
      operator: "GT",
      positiveCondition: "active",
      negativeCondition: "terminated",
    },
  });
  const operator = outlineTransform(assemble(currentFrame(wizard))).items.find((item) => item.label === "Operator");
  expect(operator.text).toBe("Greater than");

  const saved = wizardFromTransform({
    name: "Lifecycle",
    type: "dateCompare",
    attributes: {
      firstDate: "now",
      secondDate: "2020-01-01T00:00:00.000Z",
      operator: "lt",
      positiveCondition: "active",
      negativeCondition: "terminated",
    },
  }).wizard;
  expect(outlineTransform({
    name: "Lifecycle",
    type: "dateCompare",
    attributes: saved.frames[0].answers && {
      firstDate: "now",
      secondDate: "2020-01-01T00:00:00.000Z",
      operator: "lt",
      positiveCondition: "active",
      negativeCondition: "terminated",
    },
  }).items.find((item) => item.label === "Operator").text).toBe("Less than");
  const editing = beginOutlineEdit(saved, [{ key: "operator" }]);
  expect(currentFrame(editing).prompt.current).toBe("LT");
});

test("get reference identity attribute uses the deployment utility rule", () => {
  let wizard = named("Manager Email");
  wizard = pickOperation(wizard, "getReferenceIdentityAttribute");
  wizard = chooseValueKind(wizard, "preset:manager");
  wizard = pickIdentity(wizard, "email");
  wizard = confirmRefresh(wizard, false);
  expect(assemble(currentFrame(wizard))).toEqual({
    name: "Manager Email",
    type: "rule",
    attributes: {
      name: "Cloud Services Deployment Utility",
      operation: "getReferenceIdentityAttribute",
      uid: "manager",
      attributeName: "email",
    },
  });
});

test("an answered optional boolean is kept even when it is false", () => {
  let wizard = named("Second Piece");
  wizard = pickOperation(wizard, "split");
  wizard = completeText(wizard, ":");
  wizard = completeNumber(wizard, "1");
  wizard = chooseOptionals(wizard, ["throws"]);
  wizard = completeBoolean(wizard, false);
  wizard = confirmRefresh(wizard, false);
  expect(assemble(currentFrame(wizard)).attributes).toEqual({
    delimiter: ":",
    index: 1,
    throws: false,
  });
});

test("static variables are merged into attributes and reserved names are rejected", () => {
  let wizard = named("Worker Type");
  wizard = pickOperation(wizard, "static");
  wizard = completeText(wizard, "#if($workerType=='Employee')Full-Time#{else}Contingent#end");
  wizard = chooseOptionals(wizard, ["variables"]);
  expect(variableNameError(currentFrame(wizard), "value")).toMatch(/already used/);
  expect(variableNameError(currentFrame(wizard), "1bad")).toBeTruthy();
  wizard = startVariableName(wizard);
  wizard = beginVariable(wizard, "workerType");
  wizard = chooseValueKind(wizard, "application");
  wizard = pickValueSource(wizard, { id: "hr", name: "HR Source" });
  wizard = pickSchemaAttribute(wizard, "empType");
  wizard = submitAccountOpts(wizard, { sortAttribute: "created", sortDescending: true, returnFirst: false, filter: "", propertyFilter: "" });
  wizard = finishVariables(wizard);
  wizard = confirmRefresh(wizard, false);
  expect(assemble(currentFrame(wizard))).toEqual({
    name: "Worker Type",
    type: "static",
    attributes: {
      value: "#if($workerType=='Employee')Full-Time#{else}Contingent#end",
      workerType: {
        type: "accountAttribute",
        attributes: { sourceName: "HR Source", attributeName: "empType", accountSortAttribute: "created", accountSortDescending: true },
      },
    },
  });
});

test("account attribute options that were skipped stay out of the JSON", () => {
  let wizard = named("Department");
  wizard = pickOperation(wizard, "accountAttribute");
  wizard = pickFieldSource(wizard, { id: "hr", name: "HR Source" });
  wizard = pickSchemaAttribute(wizard, "department");
  expect(currentFrame(wizard).phase).toBe("optionals");
  wizard = skipOptionals(wizard);
  wizard = confirmRefresh(wizard, false);
  expect(assemble(currentFrame(wizard))).toEqual({
    name: "Department",
    type: "accountAttribute",
    attributes: { sourceName: "HR Source", attributeName: "department" },
  });
});

test("replace keeps an empty replacement so the match is deleted", () => {
  let wizard = named("Letters Only");
  wizard = pickOperation(wizard, "replace");
  wizard = completeText(wizard, "[^a-zA-Z]");
  wizard = completeText(wizard, "");
  wizard = skipOptionals(wizard);
  wizard = confirmRefresh(wizard, false);
  expect(assemble(currentFrame(wizard)).attributes).toEqual({
    regex: "[^a-zA-Z]",
    replacement: "",
  });
});

test("guided edit rebuilds a saved transform, including a nested one", () => {
  const body = {
    name: "Display Name",
    type: "concat",
    attributes: {
      values: [
        { type: "identityAttribute", attributes: { name: "firstname" } },
        " ",
        {
          type: "lower",
          requiresPeriodicRefresh: true,
          attributes: { input: { type: "identityAttribute", attributes: { name: "lastname" } } },
        },
      ],
    },
  };
  const { wizard } = wizardFromTransform(body);
  expect(assemble(currentFrame(wizard))).toEqual(body);

  const editing = editListItem(restartPrompts(wizard), 2);
  const nested = currentFrame(editing);
  expect(nested.opId).toBe("lower");
  expect(nested.phase).toBe("prompt");
  expect(nested.prompt.field.key).toBe("input");
  expect(nested.prompt.current).toEqual(body.attributes.values[2].attributes.input);
});

test("preview shows attribute values while guided edit is still on a question", () => {
  const account = restartPrompts(wizardFromTransform({
    name: "Work Email",
    type: "accountAttribute",
    attributes: { sourceName: "HR", attributeName: "email" },
  }).wizard);
  expect(previewWizard(account)).toMatchObject({
    name: "Work Email",
    type: "accountAttribute",
    attributes: { sourceName: "HR", attributeName: "email" },
  });

  const nested = restartPrompts(wizardFromTransform({
    name: "Display",
    type: "upper",
    attributes: {
      input: {
        type: "concat",
        attributes: {
          values: [
            { type: "identityAttribute", attributes: { name: "firstname" } },
            " ",
          ],
        },
      },
    },
  }).wizard);
  const body = previewWizard(nested);
  expect(body.type).toBe("upper");
  expect(body.attributes.input.type).toBe("concat");
  expect(body.attributes.input.attributes.values[0].attributes.name).toBe("firstname");
  expect(body.attributes.input.attributes.values[1]).toBe(" ");
});

test("guided edit walks a concatenation nested inside upper, then a transform inside that", () => {
  const body = {
    name: "Display",
    type: "upper",
    attributes: {
      input: {
        type: "concat",
        attributes: {
          values: [
            { type: "identityAttribute", attributes: { name: "firstname" } },
            " ",
            { type: "lower", attributes: { input: { type: "identityAttribute", attributes: { name: "lastname" } } } },
          ],
        },
      },
    },
  };
  let wizard = restartPrompts(wizardFromTransform(body).wizard);
  expect(wizard.frames.map((frame) => frame.opId)).toEqual(["upper", "concat"]);
  expect(currentFrame(wizard).prompt.type).toBe("list");
  expect(currentFrame(wizard).prompt.items).toHaveLength(3);

  wizard = editListItem(wizard, 2);
  expect(currentFrame(wizard).opId).toBe("lower");
  expect(currentFrame(wizard).prompt.field.key).toBe("input");
  expect(currentFrame(wizard).prompt.current.attributes.name).toBe("lastname");

  wizard = pickIdentity(wizard, "surname");
  expect(currentFrame(wizard).opId).toBe("concat");
  expect(currentFrame(wizard).prompt.items[2].attributes.input.attributes.name).toBe("surname");

  wizard = finishList(wizard);
  expect(currentFrame(wizard).opId).toBe("upper");
  expect(currentFrame(wizard).phase).toBe("refresh");
  wizard = confirmRefresh(wizard, false);

  const saved = assemble(currentFrame(wizard));
  expect(saved.type).toBe("upper");
  expect(saved.attributes.input.type).toBe("concat");
  expect(saved.attributes.input.attributes.values[0].attributes.name).toBe("firstname");
  expect(saved.attributes.input.attributes.values[1]).toBe(" ");
  expect(saved.attributes.input.attributes.values[2].type).toBe("lower");
  expect(saved.attributes.input.attributes.values[2].attributes.input.attributes.name).toBe("surname");
});

test("guided edit opens on the existing parameters, including ones that were optional", () => {
  const started = restartPrompts(wizardFromTransform({
    name: "Work Email",
    type: "accountAttribute",
    attributes: { sourceName: "HR", attributeName: "email", accountFilter: "!(displayName.startsWith(\"SVC-\"))" },
  }).wizard);
  expect(currentFrame(started).phase).toBe("prompt");
  expect(currentFrame(started).prompt.field.key).toBe("sourceName");
  expect(currentFrame(started).prompt.current).toBe("HR");

  let wizard = pickFieldSource(started, { id: "1", name: "HR" });
  expect(currentFrame(wizard).prompt.field.key).toBe("attributeName");
  expect(currentFrame(wizard).prompt.current).toBe("email");
  wizard = pickSchemaAttribute(wizard, "mail");
  expect(currentFrame(wizard).prompt.field.key).toBe("accountFilter");
  expect(currentFrame(wizard).prompt.current).toMatch(/SVC-/);
  wizard = completeText(wizard, currentFrame(wizard).prompt.current);
  expect(currentFrame(wizard).phase).toBe("optionals");
  expect(assemble(confirmRefresh(wizard, false).frames[0]).attributes.attributeName).toBe("mail");
});

test("a literal already in a list can be changed", () => {
  let wizard = restartPrompts(wizardFromTransform({
    name: "Display Name",
    type: "concat",
    attributes: { values: ["A", "B"] },
  }).wizard);
  wizard = editListItem(wizard, 0);
  expect(currentFrame(wizard).prompt.stage).toBe("literal");
  expect(currentFrame(wizard).prompt.current).toBe("A");
  wizard = submitLiteral(wizard, "AA");
  expect(currentFrame(wizard).prompt.items).toEqual(["AA", "B"]);
});

test("guided edit keeps a lookup default, a blank replacement, and an unknown attribute", () => {
  const lookup = wizardFromTransform({
    name: "Department",
    type: "lookup",
    requiresPeriodicRefresh: true,
    attributes: { table: { Sales: "S", default: "Other" } },
  });
  expect(assemble(currentFrame(lookup.wizard))).toEqual({
    name: "Department",
    type: "lookup",
    requiresPeriodicRefresh: true,
    attributes: { table: { Sales: "S", default: "Other" } },
  });

  const replace = wizardFromTransform({
    name: "Letters",
    type: "replace",
    attributes: { regex: "[^a-zA-Z]", replacement: "" },
  });
  expect(assemble(currentFrame(replace.wizard)).attributes.replacement).toBe("");

  const lower = wizardFromTransform({
    name: "Email",
    type: "lower",
    attributes: { input: { type: "identityAttribute", attributes: { name: "email" } }, surprise: 1 },
  });
  expect(assemble(currentFrame(lower.wizard)).attributes.surprise).toBe(1);

  expect(wizardFromTransform({ name: "X", type: "not-a-real-operation", attributes: {} }).error).toMatch(/not-a-real-operation/);
});

test("search finds concatenation from the word concatenate", () => {
  const groups = operationGroups("concatenate");
  const labels = groups.flatMap((group) => group.ops.map((entry) => entry.label));
  expect(labels).toContain("Concatenation");
});

test("outline reads a concatenation as nested plain English", () => {
  const outline = outlineTransform({
    name: "Display Name",
    type: "concat",
    attributes: {
      values: [
        { type: "identityAttribute", attributes: { name: "firstname" } },
        " ",
        {
          type: "lower",
          requiresPeriodicRefresh: true,
          attributes: { input: { type: "identityAttribute", attributes: { name: "lastname" } } },
        },
      ],
    },
  });
  expect(outline.title).toBe("Concatenation");
  expect(outline.name).toBe("Display Name");
  const values = outline.items[0];
  expect(values.label).toBe("Values");
  expect(values.children[0].nested.title).toBe("Identity Attribute");
  expect(values.children[0].nested.items[0]).toMatchObject({ label: "Identity attribute", text: "firstname" });
  expect(values.children[1].text).toBe("A space");
  expect(values.children[2].nested.title).toBe("Lower");
  expect(values.children[2].nested.items.some((item) => /evening|recalculate/i.test(item.text))).toBe(false);
  expect(outline.items.some((item) => /recalculate/i.test(item.text))).toBe(true);
  const input = values.children[2].nested.items.find((item) => item.label === "Input");
  expect(input.nested.items[0]).toMatchObject({ label: "Identity attribute", text: "lastname" });
});

test("outline reads a reference, a lookup default, and a blank replacement", () => {
  const reference = outlineTransform({
    name: "Email",
    type: "reference",
    attributes: { id: "ToLower" },
  });
  expect(reference.items[0]).toMatchObject({ label: "Transform", text: "ToLower" });

  const lookup = outlineTransform({
    name: "Department",
    type: "lookup",
    attributes: { table: { Sales: "S", default: "Other" } },
  });
  const table = lookup.items.find((item) => item.label === "Table");
  expect(table.children.map((row) => [row.label, row.text])).toEqual([
    ["Sales", "“S”"],
    ["Anything else", "“Other”"],
  ]);

  const replace = outlineTransform({
    name: "Strip",
    type: "replace",
    attributes: { regex: "[^a-z]", replacement: "" },
  });
  expect(replace.items.find((item) => item.label === "Replacement").text).toBe("Empty text");
});

test("outline explains an operation guided edit cannot rebuild", () => {
  const outline = outlineTransform({ name: "Odd", type: "not-a-real-operation", attributes: {} });
  expect(outline.sentence).toMatch(/not-a-real-operation/);
  expect(outline.items).toEqual([]);
});

test("outline says when a transform uses the mapped value", () => {
  const outline = outlineTransform({ name: "Lower Email", type: "lower", attributes: {} });
  expect(outline.items[0].text).toMatch(/mapped/);
});

test("outline does not claim the input is implicit when a mapping is set", () => {
  const account = outlineTransform({
    name: "Work Email",
    type: "accountAttribute",
    attributes: { sourceName: "HR", attributeName: "email" },
  });
  expect(JSON.stringify(account)).not.toMatch(/mapped/);
  expect(account.items.find((item) => item.label === "Source").text).toBe("HR");
  expect(account.items.find((item) => item.label === "Account attribute").text).toBe("email");

  const lower = outlineTransform({
    name: "Lower Email",
    type: "lower",
    attributes: { input: { type: "identityAttribute", attributes: { name: "email" } } },
  });
  expect(JSON.stringify(lower)).not.toMatch(/mapped/);
  expect(lower.items[0].label).toBe("Input");
  expect(lower.items[0].nested.items[0]).toMatchObject({ label: "Identity attribute", text: "email" });
});

test("guided edit opens one outline line and returns to the outline", () => {
  const display = {
    name: "Display",
    type: "upper",
    attributes: {
      input: {
        type: "concat",
        attributes: {
          values: [
            { type: "identityAttribute", attributes: { name: "firstname" } },
            " ",
            { type: "lower", attributes: { input: { type: "identityAttribute", attributes: { name: "lastname" } } } },
          ],
        },
      },
    },
  };
  const opened = wizardFromTransform(display).wizard;
  const outline = outlineTransform(display);
  expect(outline.items[0].edit).toMatchObject({ key: "input" });
  expect(outline.items[0].nested.items[0].children[2].edit).toMatchObject({ key: "values", index: 2 });

  const nameEdit = beginOutlineEdit(opened, [
    { key: "input", descend: true },
    { key: "values", index: 2 },
    { key: "input", descend: true },
    { key: "name" },
  ]);
  expect(currentFrame(nameEdit).prompt.field.key).toBe("name");
  expect(currentFrame(nameEdit).prompt.current).toBe("lastname");
  const renamed = pickIdentity(nameEdit, "surname");
  expect(renamed.frames).toHaveLength(1);
  expect(renamed.frames[0].phase).toBe("review");
  const body = previewWizard(renamed);
  expect(body.type).toBe("upper");
  expect(body.attributes.input.attributes.values[0].attributes.name).toBe("firstname");
  expect(body.attributes.input.attributes.values[1]).toBe(" ");
  expect(body.attributes.input.attributes.values[2].attributes.input.attributes.name).toBe("surname");

  const spaceEdit = beginOutlineEdit(opened, [
    { key: "input", descend: true },
    { key: "values", index: 1 },
  ]);
  expect(currentFrame(spaceEdit).prompt.stage).toBe("literal");
  expect(previewWizard(submitLiteral(spaceEdit, "-")).attributes.input.attributes.values[1]).toBe("-");

  const listEdit = beginOutlineEdit(opened, [
    { key: "input", descend: true },
    { key: "values" },
  ]);
  expect(currentFrame(listEdit).prompt.type).toBe("list");
  const listed = finishList(listEdit);
  expect(listed.frames).toHaveLength(1);
  expect(listed.frames[0].phase).toBe("review");
  expect(previewWizard(listed).attributes.input.attributes.values).toHaveLength(3);

  const account = wizardFromTransform({
    name: "Work Email",
    type: "accountAttribute",
    attributes: { sourceName: "HR", attributeName: "email" },
  }).wizard;
  const sourceEdit = beginOutlineEdit(account, [{ key: "sourceName" }]);
  expect(currentFrame(sourceEdit).prompt.type).toBe("source");
  expect(currentFrame(sourceEdit).prompt.current).toBe("HR");
  const sourced = pickFieldSource(sourceEdit, { id: "1", name: "HR-2" });
  expect(sourced.frames[0].phase).toBe("review");
  expect(previewWizard(sourced).attributes).toMatchObject({ sourceName: "HR-2", attributeName: "email" });

  const attributeEdit = beginOutlineEdit(account, [{ key: "attributeName" }]);
  expect(currentFrame(attributeEdit).prompt.type).toBe("schemaAttr");
  expect(currentFrame(attributeEdit).prompt.current).toBe("email");

  const refreshEdit = beginOutlineEdit(account, [{ refresh: true }]);
  expect(currentFrame(refreshEdit).phase).toBe("refresh");
  const nightly = confirmRefresh(refreshEdit, true);
  expect(nightly.frames[0].phase).toBe("review");
  expect(nightly.frames[0].refresh).toBe(true);
  expect(previewWizard(nightly).requiresPeriodicRefresh).toBe(true);
});

test("guided edit can remove a nested transform and keeps the primary one", () => {
  const display = {
    name: "Display",
    type: "upper",
    attributes: {
      input: {
        type: "concat",
        attributes: {
          values: [
            { type: "identityAttribute", attributes: { name: "firstname" } },
            " ",
            { type: "lower", attributes: { input: { type: "identityAttribute", attributes: { name: "lastname" } } } },
          ],
        },
      },
    },
  };
  const opened = wizardFromTransform(display).wizard;
  const lower = outlineTransform(display).items[0].nested.items[0].children[2];
  expect(lower.nested.removable).toBe(true);
  expect(lower.nested.title).toBe("Lower");

  const removed = removeOutlineTransform(opened, [
    { key: "input", descend: true },
    { key: "values", index: 2 },
  ]);
  expect(removed.frames).toHaveLength(1);
  expect(removed.frames[0].phase).toBe("review");
  const values = previewWizard(removed).attributes.input.attributes.values;
  expect(values).toHaveLength(2);
  expect(values[0].attributes.name).toBe("firstname");
  expect(values[1]).toBe(" ");
  expect(previewWizard(removed).type).toBe("upper");
  expect(previewWizard(removed).name).toBe("Display");

  const inputCleared = removeOutlineTransform(opened, [
    { key: "input", descend: true },
    { key: "values", index: 2 },
    { key: "input", descend: true },
  ]);
  const kept = previewWizard(inputCleared).attributes.input.attributes.values[2];
  expect(kept.type).toBe("lower");
  expect(kept.attributes.input).toBeUndefined();

  const two = wizardFromTransform({
    name: "Pair",
    type: "concat",
    attributes: {
      values: [
        { type: "identityAttribute", attributes: { name: "firstname" } },
        { type: "identityAttribute", attributes: { name: "lastname" } },
      ],
    },
  }).wizard;
  const blocked = removeOutlineTransform(two, [{ key: "values", index: 0 }]);
  expect(previewWizard(blocked).attributes.values).toHaveLength(2);
});

test("operations are listed alphabetically", () => {
  const labels = sortedOperations("").map((entry) => entry.label);
  const sorted = [...labels].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  expect(labels).toEqual(sorted);
  expect(labels[0]).toBe("Account Attribute");
  expect(labels.indexOf("Concatenation")).toBeLessThan(labels.indexOf("Conditional"));
});
