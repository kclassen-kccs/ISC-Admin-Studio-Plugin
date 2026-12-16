// Guided Create catalog for Identity Security Cloud transforms.
// Parameter names and which ones are required follow the operation reference:
// https://developer.sailpoint.com/docs/extensibility/transforms/operations
// Nested transforms omit `name` (only the root transform is named).

const INPUT = {
  key: "input",
  label: "Input",
  kind: "value",
  required: false,
  allowImplicit: true,
  prompt: "Where should the input come from?",
  help: "Leave this unset to use the value the identity profile or account profile maps into the transform.",
};

const RULE = "Cloud Services Deployment Utility";

const DATE_FORMATS = [
  { value: "ISO8601", label: "ISO8601", detail: "yyyy-MM-dd'T'HH:mm:ss.SSSZ" },
  { value: "LDAP", label: "LDAP", detail: "yyyyMMddHHmmss.Z" },
  { value: "PEOPLE_SOFT", label: "PeopleSoft", detail: "MM/dd/yyyy" },
  { value: "EPOCH_TIME_JAVA", label: "Java epoch", detail: "Milliseconds since 1970-01-01" },
  { value: "EPOCH_TIME_WIN32", label: "Windows epoch", detail: "100-nanosecond intervals since 1601-01-01" },
];

function op(entry) {
  return entry;
}

export const OPERATIONS = [
  op({
    id: "identityAttribute",
    type: "identityAttribute",
    label: "Identity Attribute",
    group: "Read a value",
    blurb: "Read one attribute from the identity being calculated.",
    search: "identity attribute",
    fields: [
      { key: "name", label: "Identity attribute", kind: "identityAttribute", required: true, prompt: "Which identity attribute should be read?", help: "This is the attribute name on the identity, such as email or lastname." },
    ],
  }),
  op({
    id: "accountAttribute",
    type: "accountAttribute",
    label: "Account Attribute",
    group: "Read a value",
    blurb: "Read an account attribute from a source on this identity.",
    search: "application attribute source account",
    fields: [
      { key: "sourceName", label: "Source", kind: "source", required: true, prompt: "Which source is the account on?", help: "Identity Security Cloud stores the source's display name. If that name changes later, this transform has to be updated." },
      { key: "attributeName", label: "Account attribute", kind: "schemaAttr", required: true, prompt: "Which account attribute should be read?", help: "The attribute name from that source's account schema." },
      { key: "accountSortAttribute", label: "Sort accounts by", kind: "text", required: false, placeholder: "created", prompt: "Which account attribute should decide the order when there is more than one account?", help: "Default is created, oldest first. Any schema attribute can be used." },
      { key: "accountSortDescending", label: "Newest account first", kind: "boolean", required: false, prompt: "When several accounts match, should the newest one win?", help: "No keeps the default: oldest first. Yes sets accountSortDescending." },
      { key: "accountReturnFirstLink", label: "Return the first account even when the attribute is empty", kind: "boolean", required: false, prompt: "If the first account's attribute is empty, return that empty value?", help: "No keeps the default: skip ahead to the next account that has a value." },
      { key: "accountFilter", label: "Account filter", kind: "text", required: false, preserve: true, placeholder: "!(displayName.startsWith(\"SVC-\"))", prompt: "Filter accounts in the database?", help: "A SailPoint filter combined with the source and identity. Searchable fields are nativeIdentity, displayName, and entitlements." },
      { key: "accountPropertyFilter", label: "Account property filter", kind: "text", required: false, preserve: true, placeholder: "(status != \"terminated\")", prompt: "Filter accounts in memory after they are loaded?", help: "Any account attribute can be used here, for example (department == \"Engineering\")." },
      INPUT,
    ],
  }),
  op({
    id: "reference",
    type: "reference",
    label: "Reference",
    group: "Read a value",
    blurb: "Reuse a transform that is already saved in the tenant.",
    search: "existing reference",
    fields: [
      { key: "id", label: "Transform", kind: "reference", required: true, prompt: "Which saved transform should this reference?", help: "The reference is stored under id, and the value is the transform's name." },
    ],
  }),
  op({
    id: "static",
    type: "static",
    label: "Static",
    group: "Read a value",
    blurb: "Return fixed text, or render a Velocity template.",
    search: "static velocity literal fixed",
    fields: [
      { key: "value", label: "Value", kind: "text", required: true, preserve: true, prompt: "What text should this return?", help: "A fixed string, or a Velocity template such as #if($workerType=='Employee')Full-Time#{else}Contingent#end. Variables you reference with $ can be added next.", placeholder: "Employee" },
      { key: "variables", label: "Velocity variables", kind: "variables", required: false, prompt: "Add variables used in the template?", help: "Each variable is a name such as workerType. The template reads it as $workerType. The value can itself be another transform." },
    ],
  }),
  op({
    id: "firstValid",
    type: "firstValid",
    label: "First Valid",
    group: "Read a value",
    blurb: "Return the first value that is not null.",
    search: "first valid coalesce fallback",
    fields: [
      { key: "values", label: "Values", kind: "valueList", required: true, min: 1, prompt: "What should be tried, in order?", help: "The first entry that is not null is returned. Put the preferred source first and a fallback last." },
      { key: "ignoreErrors", label: "Ignore errors", kind: "boolean", required: false, prompt: "If one entry throws an error, skip it and try the next?", help: "No keeps the default: an error stops the transform. Yes is useful when a missing manager would otherwise throw." },
    ],
  }),
  op({
    id: "displayName",
    type: "displayName",
    label: "Display Name",
    group: "Read a value",
    blurb: "Preferred name when it is set, otherwise given name, then family name.",
    search: "display name preferred given family",
    fields: [],
  }),
  op({
    id: "concat",
    type: "concat",
    label: "Concatenation",
    group: "Combine text",
    blurb: "Join two or more values into one string, with no separator added for you.",
    search: "concatenate concat join append",
    fields: [
      { key: "values", label: "Values", kind: "valueList", required: true, min: 2, prompt: "What do you want to concatenate?", help: "Add two or more pieces, in the order they should appear. A space between names is its own piece." },
    ],
  }),
  op({
    id: "join",
    type: "join",
    label: "Join",
    group: "Combine text",
    blurb: "Join two or more values with a separator between them.",
    search: "join separator concatenate",
    fields: [
      { key: "values", label: "Values", kind: "valueList", required: true, min: 2, prompt: "What do you want to join?", help: "Add two or more pieces, in order. The separator is inserted between them." },
      { key: "separator", label: "Separator", kind: "text", required: false, preserve: true, placeholder: ",", prompt: "What separator goes between the values?", help: "Default is a comma. A single space is allowed." },
    ],
  }),
  op({
    id: "lower",
    type: "lower",
    label: "Lower",
    group: "Change text",
    blurb: "Convert the input to lowercase.",
    search: "lowercase lower",
    fields: [INPUT],
  }),
  op({
    id: "upper",
    type: "upper",
    label: "Upper",
    group: "Change text",
    blurb: "Convert the input to uppercase.",
    search: "uppercase upper",
    fields: [INPUT],
  }),
  op({
    id: "trim",
    type: "trim",
    label: "Trim",
    group: "Change text",
    blurb: "Remove whitespace from both ends of the input.",
    search: "trim whitespace",
    fields: [INPUT],
  }),
  op({
    id: "substring",
    type: "substring",
    label: "Substring",
    group: "Change text",
    blurb: "Return part of the input string.",
    search: "substring slice",
    fields: [
      { key: "begin", label: "Begin index", kind: "number", required: true, allowNegative: true, prompt: "Where should the substring start?", help: "Zero-based index of the first character to keep. -1 starts at the beginning." },
      { key: "end", label: "End index", kind: "number", required: false, allowNegative: true, prompt: "Where should the substring stop?", help: "Zero-based index of the first character NOT included. -1, or skipping this, keeps everything through the end." },
      { key: "beginOffset", label: "Begin offset", kind: "number", required: false, allowNegative: true, prompt: "How many extra characters should be skipped after the begin index?", help: "Added to begin. Used only when begin is not -1." },
      { key: "endOffset", label: "End offset", kind: "number", required: false, allowNegative: true, prompt: "How many extra characters should be included after the end index?", help: "Added to end. Used only when end is set and is not -1." },
      INPUT,
    ],
  }),
  op({
    id: "split",
    type: "split",
    label: "Split",
    group: "Change text",
    blurb: "Split the input on a delimiter and return one piece.",
    search: "split delimiter",
    fields: [
      { key: "delimiter", label: "Delimiter", kind: "text", required: true, preserve: true, placeholder: ",", prompt: "What separates the pieces?", help: "A character or a regular expression." },
      { key: "index", label: "Index", kind: "number", required: true, allowNegative: false, prompt: "Which piece should be returned?", help: "Zero-based. 0 is the first piece." },
      { key: "throws", label: "Throw when the index is missing", kind: "boolean", required: false, prompt: "If that piece does not exist, should the transform throw?", help: "Yes is the default (IndexOutOfBoundsException). No returns null instead." },
      INPUT,
    ],
  }),
  op({
    id: "indexOf",
    type: "indexOf",
    label: "Index Of",
    group: "Change text",
    blurb: "Find the first position of a substring.",
    search: "index of find",
    fields: [
      { key: "substring", label: "Substring", kind: "text", required: true, preserve: true, placeholder: "@", prompt: "What substring should be located?", help: "The transform returns the zero-based index of the first match." },
      INPUT,
    ],
  }),
  op({
    id: "lastIndexOf",
    type: "lastIndexOf",
    label: "Last Index Of",
    group: "Change text",
    blurb: "Find the last position of a substring.",
    search: "last index of",
    fields: [
      { key: "substring", label: "Substring", kind: "text", required: true, preserve: true, placeholder: ".", prompt: "What substring should be located from the end?", help: "The transform returns the zero-based index of the last match." },
      INPUT,
    ],
  }),
  op({
    id: "leftPad",
    type: "leftPad",
    label: "Left Pad",
    group: "Change text",
    blurb: "Pad the left of the input out to a fixed length.",
    search: "left pad padding",
    fields: [
      { key: "length", label: "Length", kind: "text", required: true, placeholder: "8", prompt: "How long should the result be?", help: "The final length, as a whole number. The value is stored as text, which is what this operation expects." },
      { key: "padding", label: "Padding character", kind: "text", required: false, preserve: true, placeholder: "0", prompt: "What character should be added on the left?", help: "Default is a single space." },
      INPUT,
    ],
  }),
  op({
    id: "rightPad",
    type: "rightPad",
    label: "Right Pad",
    group: "Change text",
    blurb: "Pad the right of the input out to a fixed length.",
    search: "right pad padding",
    fields: [
      { key: "length", label: "Length", kind: "text", required: true, placeholder: "8", prompt: "How long should the result be?", help: "The final length, as a whole number. The value is stored as text, which is what this operation expects." },
      { key: "padding", label: "Padding character", kind: "text", required: false, preserve: true, placeholder: "0", prompt: "What character should be added on the right?", help: "Default is a single space." },
      INPUT,
    ],
  }),
  op({
    id: "replace",
    type: "replace",
    label: "Replace",
    group: "Change text",
    blurb: "Replace every match of one pattern.",
    search: "replace regex",
    fields: [
      { key: "regex", label: "Pattern", kind: "text", required: true, preserve: true, placeholder: "[^a-zA-Z]", prompt: "What pattern should be replaced?", help: "A literal string or a regular expression." },
      { key: "replacement", label: "Replacement", kind: "text", required: true, preserve: true, prompt: "What should each match be replaced with?", help: "Leave this blank to delete the match." },
      INPUT,
    ],
  }),
  op({
    id: "replaceAll",
    type: "replaceAll",
    label: "Replace All",
    group: "Change text",
    blurb: "Apply several find-and-replace pairs.",
    search: "replace all",
    fields: [
      { key: "table", label: "Replacements", kind: "table", tableRole: "replace", required: true, prompt: "Which texts should be replaced?", help: "Each row is one pattern and the text that replaces it." },
      INPUT,
    ],
  }),
  op({
    id: "nameNormalizer",
    type: "nameNormalizer",
    label: "Name Normalizer",
    group: "Change text",
    blurb: "Standardize the spelling of a name.",
    search: "name normalizer",
    fields: [INPUT],
  }),
  op({
    id: "decomposeDiacriticalMarks",
    type: "decomposeDiacriticalMarks",
    label: "Decompose Diacritical Marks",
    group: "Change text",
    blurb: "Strip accents and other diacritical marks.",
    search: "diacritical accent decompose",
    fields: [INPUT],
  }),
  op({
    id: "conditional",
    type: "conditional",
    label: "Conditional",
    group: "Decisions",
    blurb: "Return one value or another based on an equality check.",
    search: "conditional if eq",
    fields: [
      { key: "expression", label: "Expression", kind: "text", required: true, preserve: true, placeholder: "$department eq Science", prompt: "What comparison should be evaluated?", help: "The only operator is eq. Write ValueA eq ValueB. A $name reads a variable you can define in a moment. Comparisons are case-sensitive, and neither side can be null." },
      { key: "positiveCondition", label: "Value when true", kind: "value", required: true, prompt: "What should be returned when the comparison is true?", help: "A fixed string, an attribute, or another transform." },
      { key: "negativeCondition", label: "Value when false", kind: "value", required: true, prompt: "What should be returned when the comparison is false?", help: "A fixed string, an attribute, or another transform." },
      { key: "variables", label: "Variables", kind: "variables", required: false, prompt: "Add variables used in the expression or the results?", help: "A variable named department is read as $department. Its value can be another transform." },
    ],
  }),
  op({
    id: "lookup",
    type: "lookup",
    label: "Lookup",
    group: "Decisions",
    blurb: "Map an incoming value through a table of keys.",
    search: "lookup table map",
    fields: [
      { key: "table", label: "Table", kind: "table", tableRole: "lookup", required: true, prompt: "What should each incoming value map to?", help: "The input is compared to each key. Add a default so an unmatched value still returns something; without one, the transform errors." },
      INPUT,
    ],
  }),
  op({
    id: "dateCompare",
    type: "dateCompare",
    label: "Date Compare",
    group: "Dates",
    blurb: "Compare two dates and return one result or the other.",
    search: "date compare lifecycle",
    fields: [
      { key: "firstDate", label: "First date", kind: "value", required: true, allowNow: true, prompt: "What is the first date (the left side)?", help: "An ISO8601 date, the keyword now, an attribute, or another transform such as Date Format." },
      { key: "secondDate", label: "Second date", kind: "value", required: true, allowNow: true, prompt: "What is the second date (the right side)?", help: "An ISO8601 date, the keyword now, an attribute, or another transform." },
      { key: "operator", label: "Operator", kind: "select", required: true, prompt: "How should the two dates be compared?", help: "The comparison is firstDate operator secondDate.", options: [
        { value: "LT", label: "Less than", detail: "The first date is before the second" },
        { value: "LTE", label: "Less than or equal", detail: "The first date is before or the same as the second" },
        { value: "GT", label: "Greater than", detail: "The first date is after the second" },
        { value: "GTE", label: "Greater than or equal", detail: "The first date is after or the same as the second" },
      ] },
      { key: "positiveCondition", label: "Value when true", kind: "value", required: true, prompt: "What should be returned when the comparison is true?", help: "Often a lifecycle state such as active." },
      { key: "negativeCondition", label: "Value when false", kind: "value", required: true, prompt: "What should be returned when the comparison is false?", help: "Often a lifecycle state such as terminated." },
    ],
  }),
  op({
    id: "dateFormat",
    type: "dateFormat",
    label: "Date Format",
    group: "Dates",
    blurb: "Convert a date from one format to another.",
    search: "date format iso8601",
    fields: [
      { key: "inputFormat", label: "Input format", kind: "select", required: true, allowCustom: true, prompt: "What format is the incoming date?", help: "A built-in name, or a Java SimpleDateFormat pattern such as M/d/yyyy. This operation does not accept the now keyword as input.", options: DATE_FORMATS },
      { key: "outputFormat", label: "Output format", kind: "select", required: true, allowCustom: true, prompt: "What format should the date be written as?", help: "A built-in name, or a Java SimpleDateFormat pattern such as yyyy-MM-dd.", options: DATE_FORMATS },
      INPUT,
    ],
  }),
  op({
    id: "dateMath",
    type: "dateMath",
    label: "Date Math",
    group: "Dates",
    blurb: "Add, subtract, or round a date.",
    search: "date math now plus",
    fields: [
      { key: "expression", label: "Expression", kind: "text", required: true, preserve: true, placeholder: "now+1d", prompt: "What date math should run?", help: "Units are y, M, w, d, h, m, and s. Operators are + (add), - (subtract), and / (round). Examples: now, now-5d/d, +3M/h. Input dates must already be ISO8601. The result looks like yyyy-MM-dd'T'HH:mm." },
      { key: "roundUp", label: "Round up", kind: "boolean", required: false, prompt: "When the expression rounds with /, should it round up?", help: "No rounds down by truncating, which is the default. Yes truncates and adds one unit. Week rounding is not supported." },
      INPUT,
    ],
  }),
  op({
    id: "e164phone",
    type: "e164phone",
    label: "E.164 Phone",
    group: "Codes and formats",
    blurb: "Convert a phone number to E.164.",
    search: "e164 phone",
    fields: [
      { key: "defaultRegion", label: "Default region", kind: "text", required: false, placeholder: "US", prompt: "Which region should be assumed when the number has no country code?", help: "An ISO 3166-1 alpha-2 code. Default is US." },
      INPUT,
    ],
  }),
  op({
    id: "iso3166",
    type: "iso3166",
    label: "ISO3166",
    group: "Codes and formats",
    blurb: "Convert a country name or code to an ISO 3166 value.",
    search: "iso3166 country",
    fields: [
      { key: "format", label: "Format", kind: "select", required: true, prompt: "Which ISO 3166 form should be returned?", help: "alpha2 is the two-letter code, alpha3 the three-letter code, and numeric the numeric code.", options: [
        { value: "alpha2", label: "Alpha-2", detail: "Two letters, such as US" },
        { value: "alpha3", label: "Alpha-3", detail: "Three letters, such as USA" },
        { value: "numeric", label: "Numeric", detail: "The numeric country code" },
      ] },
      INPUT,
    ],
  }),
  op({
    id: "rfc5646",
    type: "rfc5646",
    label: "RFC5646",
    group: "Codes and formats",
    blurb: "Convert a three-letter language abbreviation to an RFC5646 tag.",
    search: "rfc5646 language",
    fields: [INPUT],
  }),
  op({
    id: "base64Encode",
    type: "base64Encode",
    label: "Base64 Encode",
    group: "Codes and formats",
    blurb: "Encode the input as Base64 text.",
    search: "base64 encode",
    fields: [INPUT],
  }),
  op({
    id: "base64Decode",
    type: "base64Decode",
    label: "Base64 Decode",
    group: "Codes and formats",
    blurb: "Decode Base64 text.",
    search: "base64 decode",
    fields: [INPUT],
  }),
  op({
    id: "uuid",
    type: "uuid",
    label: "UUID Generator",
    group: "Generate a value",
    blurb: "Generate a random UUID.",
    search: "uuid guid",
    fields: [],
  }),
  op({
    id: "usernameGenerator",
    type: "usernameGenerator",
    label: "Username Generator",
    group: "Generate a value",
    blurb: "Build a unique account name from a list of patterns.",
    search: "username generator uniqueCounter",
    fields: [
      { key: "patterns", label: "Patterns", kind: "patterns", required: true, prompt: "Which username patterns should be tried, in order?", help: "Each pattern is Velocity, for example $fi.$ln${uniqueCounter}. Variables such as $fi are defined next. A pattern that uses uniqueCounter must be last — later patterns are not tried. cloudMaxSize and cloudMaxUniqueChecks belong on the account create profile, not on this transform." },
      { key: "sourceCheck", label: "Check the source directly", kind: "boolean", required: false, prompt: "Should uniqueness be checked on the target system, not only in Identity Security Cloud?", help: "Yes queries the source when it supports getObject, and only against the account ID. No, the default, checks only the Identity Security Cloud account database." },
      { key: "variables", label: "Pattern variables", kind: "variables", required: false, prompt: "Add the variables used in the patterns?", help: "A variable named fi is read as $fi. Its value is usually the first initial or another transform." },
    ],
  }),
  op({
    id: "getEndOfString",
    type: "rule",
    label: "Get End of String",
    group: "Rules",
    blurb: "Keep the last N characters of the input.",
    search: "get end of string rightmost rule",
    fixed: { name: RULE, operation: "getEndOfString" },
    fields: [
      { key: "numChars", label: "Number of characters", kind: "text", required: true, placeholder: "4", prompt: "How many characters from the end should be kept?", help: "A whole number, stored as text." },
      INPUT,
    ],
  }),
  op({
    id: "generateRandomString",
    type: "rule",
    label: "Generate Random String",
    group: "Rules",
    blurb: "Generate a random string, optionally with numbers and special characters.",
    search: "generate random string password rule",
    fixed: { name: RULE, operation: "generateRandomString" },
    fields: [
      { key: "length", label: "Length", kind: "text", required: true, placeholder: "16", prompt: "How long should the random string be?", help: "A whole number up to 450, stored as text." },
      { key: "includeNumbers", label: "Include numbers", kind: "boolean", required: true, asString: true, prompt: "Should the string include numbers?", help: "Stored as the text true or false, which is what this rule expects." },
      { key: "includeSpecialChars", label: "Include special characters", kind: "boolean", required: true, asString: true, prompt: "Should the string include special characters?", help: "Special characters are ! @ # $ % & * ( ) + < > ?" },
    ],
  }),
  op({
    id: "randomAlphaNumeric",
    type: "rule",
    label: "Random Alphanumeric",
    group: "Rules",
    blurb: "Generate a random string of letters and numbers.",
    search: "random alphanumeric rule",
    fixed: { name: RULE, operation: "randomAlphaNumeric" },
    fields: [
      { key: "length", label: "Length", kind: "text", required: true, placeholder: "32", prompt: "How long should the random string be?", help: "A whole number, stored as text." },
    ],
  }),
  op({
    id: "randomNumeric",
    type: "rule",
    label: "Random Numeric",
    group: "Rules",
    blurb: "Generate a random string of digits.",
    search: "random numeric rule",
    fixed: { name: RULE, operation: "randomNumeric" },
    fields: [
      { key: "length", label: "Length", kind: "text", required: true, placeholder: "32", prompt: "How long should the random number be?", help: "A whole number, stored as text." },
    ],
  }),
  op({
    id: "getReferenceIdentityAttribute",
    type: "rule",
    label: "Get Reference Identity Attribute",
    group: "Rules",
    blurb: "Read an identity attribute from another user, often the manager.",
    search: "get reference identity attribute manager rule",
    fixed: { name: RULE, operation: "getReferenceIdentityAttribute" },
    fields: [
      { key: "uid", label: "Whose attribute", kind: "value", required: true, literalDetail: "A specific username", presets: [{ id: "manager", label: "The user's manager", detail: "The manager keyword", value: "manager" }], prompt: "Whose identity attribute should be read?", help: "manager looks up the user's manager. A username reads that specific identity. Another transform can calculate the username." },
      { key: "attributeName", label: "Identity attribute", kind: "identityAttribute", required: true, prompt: "Which of that identity's attributes should be returned?", help: "The attribute name on the referenced identity, such as email." },
    ],
  }),
  op({
    id: "customRule",
    type: "rule",
    label: "Custom Rule",
    group: "Rules",
    blurb: "Call a rule by name and operation, with any extra attributes.",
    search: "custom rule",
    fields: [
      { key: "name", label: "Rule name", kind: "text", required: true, prompt: "What is the rule's name?", help: "The name of the rule already installed in the tenant." },
      { key: "operation", label: "Operation", kind: "text", required: false, prompt: "Which operation should the rule run?", help: "The operation string the rule expects. Skip this when the rule does not take an operation." },
      { key: "extras", label: "Extra attributes", kind: "extras", required: false, prompt: "Does the rule need any other attributes?", help: "Each row becomes an attribute on the rule transform. name and operation are already set." },
    ],
  }),
];

export function valueKindChoices(field, { forList } = {}) {
  const choices = [];
  if (field.allowImplicit && !forList) {
    choices.push({ id: "implicit", label: "The mapped value", detail: "Use whatever this transform is mapped to" });
  }
  for (const preset of field.presets || []) {
    choices.push({ id: `preset:${preset.id}`, label: preset.label, detail: preset.detail });
  }
  if (field.allowNow) {
    choices.push({ id: "now", label: "Current date and time", detail: "The now keyword" });
  }
  choices.push(
    { id: "literal", label: "Literal", detail: field.literalDetail || "Fixed text, including spaces" },
    { id: "identity", label: "Identity Attribute", detail: "An attribute on the identity" },
    { id: "application", label: "Application Attribute", detail: "An account attribute on a source" },
    { id: "transform", label: "Another transform", detail: "Nest a different operation and its parameters" },
    { id: "reference", label: "An existing transform", detail: "Reference a transform already saved in the tenant" },
  );
  return choices;
}

export function getOperation(id) {
  return OPERATIONS.find((entry) => entry.id === id) || null;
}

export function operationGroups(query) {
  const q = (query || "").trim().toLowerCase();
  const groups = [];
  for (const entry of OPERATIONS) {
    if (q) {
      const hay = `${entry.label} ${entry.type} ${entry.blurb} ${entry.search || ""} ${entry.fixed?.operation || ""}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    let group = groups.find((g) => g.name === entry.group);
    if (!group) {
      group = { name: entry.group, ops: [] };
      groups.push(group);
    }
    group.ops.push(entry);
  }
  for (const group of groups) {
    group.ops.sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
  }
  return groups;
}

// One alphabetical list. Group headers stay available from operationGroups
// for callers that still want them, but the picker shows every operation
// A–Z by its label.
export function sortedOperations(query) {
  return operationGroups(query)
    .flatMap((group) => group.ops)
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
}

function emptyAccountOpts() {
  return { sortAttribute: "", sortDescending: false, returnFirst: false, filter: "", propertyFilter: "" };
}

export function initialFrame({ includeName }) {
  return {
    includeName,
    phase: includeName ? "name" : "op",
    name: "",
    opId: null,
    answers: {},
    picks: {},
    requiredIndex: 0,
    optionalsDone: false,
    optionalQueue: [],
    refresh: false,
    prompt: null,
  };
}

export function initialWizard() {
  return { frames: [initialFrame({ includeName: true })] };
}

export function currentFrame(wizard) {
  return wizard.frames[wizard.frames.length - 1];
}

function isEditableNested(value) {
  // Identity attributes and references are edited in place. Every other
  // nested operation (concatenation, lower, account attribute, …) has its
  // own parameters, so guided edit walks into it.
  return !!value && typeof value === "object" && !Array.isArray(value) && typeof value.type === "string"
    && value.type !== "identityAttribute"
    && value.type !== "reference";
}

function maybeDescend(wizard) {
  const prompt = currentFrame(wizard)?.prompt;
  if (!prompt || prompt.type !== "value" || prompt.stage !== "kind" || prompt.replacing || prompt.outlineHold) return wizard;
  if (!isEditableNested(prompt.current)) return wizard;
  return editCurrentValue(wizard);
}

function updateTop(wizard, fn) {
  const frames = wizard.frames.slice();
  frames[frames.length - 1] = fn(frames[frames.length - 1]);
  return commitNestedRefresh(liftOutline(maybeDescend({ frames })));
}

// requiresPeriodicRefresh belongs on the saved transform only. A nested
// operation that has finished its questions is written back immediately.
function commitNestedRefresh(wizard) {
  let current = wizard;
  while (true) {
    const frame = currentFrame(current);
    if (!frame || frame.includeName || frame.phase !== "refresh") return current;
    current = confirmRefresh(current, false);
  }
}

function patchPrompt(frame, patch) {
  return { ...frame, prompt: { ...frame.prompt, ...patch } };
}

export function optionalFields(op) {
  return (op?.fields || []).filter((field) => !field.required);
}

function startPrompt(field, seed) {
  const seeded = seed !== undefined;
  switch (field.kind) {
    case "text":
      return { type: "text", field, ...(seeded ? { current: seed } : {}) };
    case "number":
      return { type: "number", field, ...(seeded ? { current: seed } : {}) };
    case "boolean":
      return { type: "boolean", field, ...(seeded ? { current: seed } : {}) };
    case "select":
      return { type: "select", field, ...(seeded ? { current: seed } : {}) };
    case "identityAttribute":
      return { type: "identity", field, ...(seeded ? { current: seed } : {}) };
    case "source":
      return { type: "source", field, ...(seeded ? { current: seed } : {}) };
    case "schemaAttr":
      return { type: "schemaAttr", field, ...(seeded ? { current: seed } : {}) };
    case "reference":
      return { type: "reference", field, ...(seeded ? { current: seed } : {}) };
    case "table":
      return { type: "table", field, ...(seeded ? { current: seed } : {}) };
    case "extras":
      return { type: "extras", field, ...(seeded ? { current: seed } : {}) };
    case "patterns":
      return { type: "patterns", field, ...(seeded ? { current: seed } : {}) };
    case "variables":
      return { type: "variables", field, items: seeded && Array.isArray(seed) ? seed.slice() : [], stage: "ask", varName: "" };
    case "valueList":
      return { type: "list", field, items: seeded && Array.isArray(seed) ? seed.slice() : [], stage: "menu" };
    case "value":
      return { type: "value", field, stage: "kind", ...(seeded ? { current: seed } : {}) };
    default:
      throw new Error(`Unknown field kind ${field.kind}`);
  }
}

function seedFor(frame, key) {
  const seed = frame.seed || {};
  return Object.prototype.hasOwnProperty.call(seed, key) ? seed[key] : undefined;
}

function openNext(frame) {
  const operation = getOperation(frame.opId);
  const required = operation.fields.filter((field) => field.required);
  if (frame.requiredIndex < required.length) {
    return {
      ...frame,
      phase: "prompt",
      requiredIndex: frame.requiredIndex + 1,
      prompt: startPrompt(required[frame.requiredIndex], seedFor(frame, required[frame.requiredIndex].key)),
    };
  }
  // An edit asks for optional values that are already set, with those values
  // filled in, before offering any optionals that are still empty.
  if (frame.editing && !frame.optionalsDone && frame.optionalQueue.length) {
    const key = frame.optionalQueue[0];
    const field = operation.fields.find((entry) => entry.key === key);
    return {
      ...frame,
      phase: "prompt",
      optionalQueue: frame.optionalQueue.slice(1),
      prompt: startPrompt(field, seedFor(frame, field.key)),
    };
  }
  if (!frame.optionalsDone) {
    const pending = optionalFields(operation).filter((field) => !Object.prototype.hasOwnProperty.call(frame.answers, field.key));
    if (pending.length === 0) {
      return { ...frame, phase: "refresh", prompt: null, optionalsDone: true };
    }
    return { ...frame, phase: "optionals", prompt: null };
  }
  if (frame.optionalQueue.length) {
    const key = frame.optionalQueue[0];
    const field = operation.fields.find((entry) => entry.key === key);
    return {
      ...frame,
      phase: "prompt",
      optionalQueue: frame.optionalQueue.slice(1),
      prompt: startPrompt(field, seedFor(frame, field.key)),
    };
  }
  return { ...frame, phase: "refresh", prompt: null };
}

function settleOutline(frame, answers) {
  const operation = getOperation(frame.opId);
  return {
    ...frame,
    answers,
    seed: answers,
    phase: "review",
    prompt: null,
    picks: {},
    requiredIndex: (operation?.fields || []).filter((field) => field.required).length,
    optionalsDone: true,
    optionalQueue: [],
    cleared: [],
  };
}

// A finished nested outline edit is written back into its parent until the
// root outline is showing again.
function liftOutline(wizard) {
  let frames = wizard.frames.slice();
  while (frames.length > 1 && frames[frames.length - 1].phase === "review" && frames[frames.length - 1].focus === "outline") {
    const built = assemble(frames[frames.length - 1]);
    const parent = acceptValue(frames[frames.length - 2], built);
    frames = [...frames.slice(0, -2), parent];
  }
  return { frames };
}

function advanceWithAnswer(frame, value) {
  if (frame.prompt?.preservedKey) {
    const preserved = { ...(frame.preserved || {}), [frame.prompt.preservedKey]: value };
    const next = { ...frame, preserved };
    if (frame.focus === "outline") return settleOutline(next, frame.answers);
    return next;
  }
  const key = frame.prompt.field.key;
  const answers = { ...frame.answers, [key]: value };
  if (frame.focus === "outline") return settleOutline(frame, answers);
  return openNext({ ...frame, answers, prompt: null });
}

function acceptValue(frame, value) {
  const prompt = frame.prompt;
  if (prompt.type === "list") {
    const items = prompt.items.slice();
    if (Number.isInteger(prompt.replaceAt)) items.splice(prompt.replaceAt, 0, value);
    else items.push(value);
    if (frame.focus === "outline" && Number.isInteger(prompt.replaceAt)) {
      return settleOutline(frame, { ...frame.answers, [prompt.field.key]: items });
    }
    return patchPrompt(frame, { items, stage: "menu", replaceAt: undefined });
  }
  if (prompt.type === "variables") {
    return patchPrompt(frame, {
      items: [...prompt.items, { name: prompt.varName, value }],
      stage: "ask",
      varName: "",
    });
  }
  return advanceWithAnswer(frame, value);
}

export function submitName(wizard, name) {
  const trimmed = name.trim();
  if (!trimmed) return wizard;
  return updateTop(wizard, (frame) => ({ ...frame, name: trimmed, phase: "op" }));
}

export function pickOperation(wizard, opId) {
  if (!getOperation(opId)) return wizard;
  return updateTop(wizard, (frame) => openNext({
    ...frame,
    opId,
    answers: {},
    picks: {},
    requiredIndex: 0,
    optionalsDone: false,
    optionalQueue: [],
    refresh: false,
    prompt: null,
  }));
}

export function completeText(wizard, text) {
  return updateTop(wizard, (frame) => {
    const field = frame.prompt.field;
    const value = field.preserve ? text : String(text).trim();
    if (!field.preserve && value === "") return frame;
    return advanceWithAnswer(frame, value);
  });
}

export function completeNumber(wizard, text) {
  return updateTop(wizard, (frame) => {
    const field = frame.prompt.field;
    if (String(text).trim() === "") return frame;
    const value = Number(text);
    if (!Number.isInteger(value)) return frame;
    if (value < 0 && !field.allowNegative) return frame;
    return advanceWithAnswer(frame, value);
  });
}

export function completeBoolean(wizard, value) {
  return updateTop(wizard, (frame) => advanceWithAnswer(frame, !!value));
}

export function completeSelect(wizard, value) {
  return updateTop(wizard, (frame) => advanceWithAnswer(frame, value));
}

export function skipCurrent(wizard) {
  return updateTop(wizard, (frame) => {
    if (!frame.prompt || frame.prompt.field.required) return frame;
    const key = frame.prompt.field.key;
    if (frame.focus === "outline") {
      const answers = { ...frame.answers };
      delete answers[key];
      return settleOutline(frame, answers);
    }
    const cleared = new Set(frame.cleared || []);
    cleared.add(key);
    return openNext({ ...frame, prompt: null, cleared: [...cleared] });
  });
}

export function pickFieldSource(wizard, source) {
  return updateTop(wizard, (frame) => advanceWithAnswer(
    { ...frame, picks: { ...frame.picks, sourceId: source.id } },
    source.name
  ));
}

export function pickIdentity(wizard, name) {
  const trimmed = String(name || "").trim();
  if (!trimmed) return wizard;
  return updateTop(wizard, (frame) => {
    if (frame.prompt.type === "identity") return advanceWithAnswer(frame, trimmed);
    return acceptValue(frame, { type: "identityAttribute", attributes: { name: trimmed } });
  });
}

export function pickReference(wizard, name) {
  const trimmed = String(name || "").trim();
  if (!trimmed) return wizard;
  return updateTop(wizard, (frame) => {
    if (frame.prompt.type === "reference") return advanceWithAnswer(frame, trimmed);
    return acceptValue(frame, { type: "reference", attributes: { id: trimmed } });
  });
}

export function chooseValueKind(wizard, kind) {
  if (kind === "transform") {
    const marked = updateTop(wizard, (frame) => patchPrompt(frame, { stage: "nested" }));
    return { frames: [...marked.frames, initialFrame({ includeName: false })] };
  }
  if (kind === "now") {
    return updateTop(wizard, (frame) => acceptValue(frame, "now"));
  }
  if (kind === "implicit") {
    return updateTop(wizard, (frame) => {
      if (frame.focus !== "outline") return openNext({ ...frame, prompt: null });
      const answers = { ...frame.answers };
      delete answers[frame.prompt.field.key];
      return settleOutline(frame, answers);
    });
  }
  if (kind.startsWith("preset:")) {
    const id = kind.slice("preset:".length);
    return updateTop(wizard, (frame) => {
      const preset = (frame.prompt.field.presets || []).find((entry) => entry.id === id);
      if (!preset) return frame;
      return acceptValue(frame, preset.value);
    });
  }
  // "application" collects a source, then an account attribute, then optional account filters.
  const stage = kind === "application" ? "source" : kind;
  return updateTop(wizard, (frame) => patchPrompt(frame, {
    stage,
    source: null,
    attributeName: "",
    accountOpts: emptyAccountOpts(),
  }));
}

export function submitLiteral(wizard, text) {
  return updateTop(wizard, (frame) => acceptValue(frame, text));
}

export function pickValueSource(wizard, source) {
  return updateTop(wizard, (frame) => patchPrompt(frame, { stage: "attr", source }));
}

export function pickSchemaAttribute(wizard, name) {
  const trimmed = String(name || "").trim();
  if (!trimmed) return wizard;
  return updateTop(wizard, (frame) => {
    if (frame.prompt.type === "schemaAttr") return advanceWithAnswer(frame, trimmed);
    return patchPrompt(frame, { stage: "accountOpts", attributeName: trimmed, accountOpts: emptyAccountOpts() });
  });
}

export function editAccountOpts(wizard, accountOpts) {
  return updateTop(wizard, (frame) => patchPrompt(frame, { accountOpts }));
}

export function accountValue(sourceName, attributeName, options) {
  const attributes = { sourceName, attributeName };
  if (options) {
    if (options.sortAttribute) attributes.accountSortAttribute = options.sortAttribute;
    if (options.sortDescending) attributes.accountSortDescending = true;
    if (options.returnFirst) attributes.accountReturnFirstLink = true;
    if (options.filter) attributes.accountFilter = options.filter;
    if (options.propertyFilter) attributes.accountPropertyFilter = options.propertyFilter;
  }
  return { type: "accountAttribute", attributes };
}

export function submitAccountOpts(wizard, options) {
  return updateTop(wizard, (frame) => {
    const prompt = frame.prompt;
    return acceptValue(frame, accountValue(prompt.source.name, prompt.attributeName, options));
  });
}

export function finishList(wizard) {
  return updateTop(wizard, (frame) => {
    const min = frame.prompt.field.min || 1;
    if (frame.prompt.items.length < min) return frame;
    return advanceWithAnswer(frame, frame.prompt.items);
  });
}

export function removeListItem(wizard, index) {
  return updateTop(wizard, (frame) => {
    const items = frame.prompt.items.slice();
    items.splice(index, 1);
    return patchPrompt(frame, { items });
  });
}

export function moveListItem(wizard, index, direction) {
  return updateTop(wizard, (frame) => {
    const items = frame.prompt.items.slice();
    const next = index + direction;
    if (next < 0 || next >= items.length) return frame;
    const [item] = items.splice(index, 1);
    items.splice(next, 0, item);
    return patchPrompt(frame, { items });
  });
}

export function removeVariable(wizard, index) {
  return updateTop(wizard, (frame) => {
    const items = frame.prompt.items.slice();
    items.splice(index, 1);
    return patchPrompt(frame, { items });
  });
}

export function startVariableName(wizard) {
  return updateTop(wizard, (frame) => patchPrompt(frame, { stage: "name", varName: "" }));
}

export function variableNameError(frame, name) {
  const trimmed = String(name || "").trim();
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(trimmed)) {
    return "Start with a letter or underscore. Then use letters, numbers, or underscores.";
  }
  const operation = getOperation(frame.opId);
  const taken = new Set([
    ...Object.keys(operation.fixed || {}),
    ...operation.fields.map((field) => field.key),
    ...(frame.prompt.items || []).map((item) => item.name),
  ]);
  if (taken.has(trimmed)) return "That name is already used by this transform.";
  return null;
}

export function beginVariable(wizard, name) {
  const trimmed = String(name || "").trim();
  return updateTop(wizard, (frame) => {
    if (variableNameError(frame, trimmed)) return frame;
    return patchPrompt(frame, { stage: "kind", varName: trimmed });
  });
}

export function finishVariables(wizard) {
  return updateTop(wizard, (frame) => advanceWithAnswer(frame, frame.prompt.items));
}

export function completePatterns(wizard, items) {
  const cleaned = items.map((item) => String(item)).filter((item) => item !== "");
  if (!cleaned.length) return wizard;
  return updateTop(wizard, (frame) => advanceWithAnswer(frame, cleaned));
}

export function completeTable(wizard, { rows, defaultValue }) {
  return updateTop(wizard, (frame) => {
    const field = frame.prompt.field;
    const cleaned = (rows || []).filter((row) => String(row.key || "").trim() !== "");
    if (field.kind === "extras") {
      if (!cleaned.length) return advanceWithAnswer(frame, []);
      return advanceWithAnswer(frame, cleaned.map((row) => ({ key: String(row.key).trim(), value: row.value })));
    }
    const fallback = defaultValue == null ? "" : defaultValue;
    if (!cleaned.length && fallback === "") return frame;
    return advanceWithAnswer(frame, {
      rows: cleaned.map((row) => ({ key: String(row.key).trim(), value: row.value })),
      defaultValue: fallback,
    });
  });
}

export function skipOptionals(wizard) {
  return updateTop(wizard, (frame) => openNext({ ...frame, optionalsDone: true, optionalQueue: [] }));
}

export function chooseOptionals(wizard, keys) {
  const operation = getOperation(currentFrame(wizard).opId);
  const allowed = new Set(optionalFields(operation).map((field) => field.key));
  const queue = (keys || []).filter((key) => allowed.has(key));
  return updateTop(wizard, (frame) => openNext({ ...frame, optionalsDone: true, optionalQueue: queue }));
}

function matchOperation(transform) {
  if (!transform?.type) return null;
  const attributes = transform.attributes || {};
  if (transform.type === "rule") {
    const specific = OPERATIONS.find((entry) =>
      entry.fixed && entry.fixed.name === attributes.name && entry.fixed.operation === attributes.operation
    );
    return specific || getOperation("customRule");
  }
  return OPERATIONS.find((entry) => entry.type === transform.type && !entry.fixed) || null;
}

function decodeAnswer(field, raw) {
  if (field.kind === "boolean") {
    return field.asString ? raw === true || raw === "true" : raw === true;
  }
  if (field.kind === "table") {
    const table = raw && typeof raw === "object" ? raw : {};
    return {
      rows: Object.entries(table).filter(([key]) => key !== "default").map(([key, value]) => ({ key, value })),
      defaultValue: Object.prototype.hasOwnProperty.call(table, "default") ? table.default : "",
    };
  }
  if (field.kind === "number" && typeof raw === "string" && /^-?\d+$/.test(raw)) return Number(raw);
  return raw;
}

// Pull a saved transform's attributes back into wizard answers. Variable and
// extra-attribute fields consume every key that is not a declared field.
// Anything left over is preserved so a later save does not drop it.
function answersFrom(operation, attributes) {
  const answers = {};
  const consumed = new Set(Object.keys(operation.fixed || {}));
  for (const field of operation.fields) {
    if (field.kind === "variables" || field.kind === "extras") continue;
    if (!Object.prototype.hasOwnProperty.call(attributes, field.key)) continue;
    answers[field.key] = decodeAnswer(field, attributes[field.key]);
    consumed.add(field.key);
  }
  const rest = Object.entries(attributes).filter(([key]) => !consumed.has(key)).map(([key, value]) => ({ key, value }));
  const variableField = operation.fields.find((field) => field.kind === "variables");
  const extrasField = operation.fields.find((field) => field.kind === "extras");
  if (variableField && rest.length) {
    answers[variableField.key] = rest.map((row) => ({ name: row.key, value: row.value }));
    return { answers, preserved: {} };
  }
  if (extrasField && rest.length) {
    answers[extrasField.key] = rest;
    return { answers, preserved: {} };
  }
  return { answers, preserved: Object.fromEntries(rest.map((row) => [row.key, row.value])) };
}

function frameFromTransform(transform, { includeName }) {
  const operation = matchOperation(transform);
  if (!operation) {
    return { error: `Outline edit does not cover the "${transform?.type || "unknown"}" operation. Use the JSON tab to edit it.` };
  }
  const { answers, preserved } = answersFrom(operation, transform.attributes || {});
  return {
    frame: {
      includeName,
      phase: "review",
      name: includeName ? (transform.name || "") : "",
      opId: operation.id,
      answers,
      seed: answers,
      preserved,
      picks: {},
      requiredIndex: operation.fields.filter((field) => field.required).length,
      optionalsDone: true,
      optionalQueue: [],
      refresh: transform.requiresPeriodicRefresh === true,
      prompt: null,
      editing: true,
    },
  };
}

function nestedEditFrames(value) {
  const built = frameFromTransform(value, { includeName: false });
  if (built.error) return built;
  // restartPrompts walks this operation's own parameters, and descends again
  // when one of those parameters is itself a nested operation.
  return restartPrompts({ frames: [built.frame] });
}

// A saved transform opened for guided edit. Lands on the review of its
// current definition. Name and operation stay as they are: ISC treats both
// as immutable on update. Returns { error } when the operation is not one
// this wizard can rebuild.
export function wizardFromTransform(transform) {
  const built = frameFromTransform(transform, { includeName: true });
  if (built.error) return built;
  return { wizard: { frames: [built.frame] } };
}

function descendOutline(frames, frame, field, value, listIndex) {
  const nested = frameFromTransform(value, { includeName: false });
  if (nested.error) return null;
  const prompt = Number.isInteger(listIndex)
    ? {
      type: "list",
      field,
      items: (Array.isArray(frame.answers[field.key]) ? frame.answers[field.key] : []).filter((_, index) => index !== listIndex),
      stage: "menu",
      replaceAt: listIndex,
    }
    : { type: "value", field, stage: "nested", current: value, outlineHold: true };
  const next = frames.slice();
  next[next.length - 1] = { ...frame, focus: "outline", phase: "prompt", prompt };
  next.push({ ...nested.frame, focus: "outline" });
  return { frames: next };
}

function openOutlineListItem(frames, frame, field, raw, index) {
  const items = (Array.isArray(raw) ? raw : []).slice();
  const item = items[index];
  if (item == null || Array.isArray(item)) return null;
  items.splice(index, 1);
  const prompt = typeof item !== "object"
    ? { type: "list", field, items, stage: "literal", replaceAt: index, current: String(item) }
    : {
      type: "list",
      field,
      items,
      stage: "kind",
      replaceAt: index,
      current: item,
      outlineHold: isEditableNested(item),
    };
  const next = frames.slice();
  next[next.length - 1] = { ...frame, focus: "outline", phase: "prompt", prompt };
  return { frames: next };
}

function applyOutlineStep(wizard, step, last) {
  const frames = wizard.frames.slice();
  const frame = frames[frames.length - 1];
  if (step?.refresh) {
    if (!last || !frame.includeName) return null;
    frames[frames.length - 1] = { ...frame, focus: "outline", phase: "refresh", prompt: null };
    return { frames };
  }
  if (step?.preserved) {
    if (!last) return null;
    const current = frame.preserved?.[step.preserved];
    frames[frames.length - 1] = {
      ...frame,
      focus: "outline",
      phase: "prompt",
      prompt: {
        type: "text",
        preservedKey: step.preserved,
        field: {
          key: step.preserved,
          label: step.preserved,
          kind: "text",
          required: true,
          preserve: true,
          prompt: `What is the value of ${step.preserved}?`,
          help: "Outline edit keeps this attribute even though it is not one of the usual questions.",
        },
        current: typeof current === "string" ? current : (current == null ? "" : JSON.stringify(current)),
      },
    };
    return { frames };
  }
  const operation = getOperation(frame.opId);
  const field = operation?.fields.find((entry) => entry.key === step?.key);
  if (!field) return null;
  const raw = Object.prototype.hasOwnProperty.call(frame.answers || {}, field.key) ? frame.answers[field.key] : undefined;
  if (!last) {
    if (field.kind === "valueList" && Number.isInteger(step.index)) {
      const item = Array.isArray(raw) ? raw[step.index] : undefined;
      if (!isTransformNode(item)) return null;
      return descendOutline(frames, frame, field, item, step.index);
    }
    if (isTransformNode(raw)) return descendOutline(frames, frame, field, raw, null);
    return null;
  }
  if (field.kind === "valueList" && Number.isInteger(step.index)) {
    return openOutlineListItem(frames, frame, field, raw, step.index);
  }
  const matched = field.kind === "select" ? matchingOption(field, raw) : null;
  const prompt = startPrompt(field, step.implicit ? undefined : (matched ? matched.value : raw));
  if (field.kind === "value" && isEditableNested(raw) && !step.implicit) prompt.outlineHold = true;
  frames[frames.length - 1] = { ...frame, focus: "outline", phase: "prompt", prompt };
  return { frames };
}

// Open one outline line for editing. The rest of the transform stays as it
// is, and finishing the line returns to the outline instead of the next question.
export function beginOutlineEdit(wizard, path) {
  if (!Array.isArray(path) || path.length === 0) return wizard;
  let rebuilt;
  try {
    rebuilt = wizardFromTransform(previewWizard(wizard));
  } catch {
    return wizard;
  }
  if (rebuilt.error || !rebuilt.wizard) return wizard;
  let next = { frames: [{ ...rebuilt.wizard.frames[0], focus: "outline" }] };
  for (let i = 0; i < path.length; i += 1) {
    const stepped = applyOutlineStep(next, path[i], i === path.length - 1);
    if (!stepped) return wizard;
    next = stepped;
  }
  return next;
}

function outlineBase(wizard) {
  try {
    const rebuilt = wizardFromTransform(previewWizard(wizard));
    if (rebuilt.error || !rebuilt.wizard) return null;
    return { frames: [{ ...rebuilt.wizard.frames[0], focus: "outline" }] };
  } catch {
    return null;
  }
}

// Drop one nested transform. The primary transform's name and operation stay.
// A list keeps at least its minimum number of values.
function withoutNested(frame, step) {
  const operation = getOperation(frame.opId);
  const field = operation?.fields.find((entry) => entry.key === step?.key);
  if (!field) return null;
  const answers = { ...(frame.answers || {}) };
  if (field.kind === "valueList" && Number.isInteger(step.index)) {
    const items = Array.isArray(answers[field.key]) ? answers[field.key].slice() : [];
    if (!isTransformNode(items[step.index])) return null;
    if (items.length - 1 < (field.min || 1)) return null;
    items.splice(step.index, 1);
    answers[field.key] = items;
    return settleOutline(frame, answers);
  }
  if (!isTransformNode(answers[field.key])) return null;
  delete answers[field.key];
  return settleOutline(frame, answers);
}

export function removeOutlineTransform(wizard, path) {
  if (!Array.isArray(path) || path.length === 0) return wizard;
  let next = outlineBase(wizard);
  if (!next) return wizard;
  for (let i = 0; i < path.length - 1; i += 1) {
    const stepped = applyOutlineStep(next, path[i], false);
    if (!stepped) return wizard;
    next = stepped;
  }
  const frames = next.frames.slice();
  const cleared = withoutNested(frames[frames.length - 1], path[path.length - 1]);
  if (!cleared) return wizard;
  frames[frames.length - 1] = cleared;
  return liftOutline({ frames });
}

// Rebuild one nested transform already sitting in a value list, then put
// it back in the same position when its questions are finished.
export function editListItem(wizard, index) {
  const frame = currentFrame(wizard);
  const item = frame.prompt?.items?.[index];
  if (item == null || Array.isArray(item)) return wizard;
  const items = frame.prompt.items.slice();
  items.splice(index, 1);
  if (typeof item !== "object") {
    return updateTop(wizard, () => patchPrompt(frame, {
      items,
      stage: "literal",
      replaceAt: index,
      current: String(item),
    }));
  }
  const nested = nestedEditFrames(item);
  if (nested.error) return wizard;
  const frames = wizard.frames.slice();
  frames[frames.length - 1] = { ...frame, prompt: { ...frame.prompt, items, replaceAt: index } };
  return { frames: [...frames, ...nested.frames] };
}

// Rebuild the transform currently offered as "Keep this" on a value question.
export function editCurrentValue(wizard) {
  const frame = currentFrame(wizard);
  const current = frame.prompt?.current;
  if (!isEditableNested(current) || frame.prompt?.stage === "nested") return wizard;
  const nested = nestedEditFrames(current);
  if (nested.error) return wizard;
  const frames = wizard.frames.slice();
  frames[frames.length - 1] = patchPrompt(frame, { stage: "nested" });
  return { frames: [...frames, ...nested.frames] };
}

// Step out of a nested operation and pick a different value for the parent.
// The root operation is unchanged: Identity Security Cloud does not allow
// the saved transform's type to be edited.
export function replaceNested(wizard) {
  if (wizard.frames.length < 2) return wizard;
  const frames = wizard.frames.slice(0, -1);
  const parent = frames[frames.length - 1];
  if (parent.prompt?.stage !== "nested") return wizard;
  frames[frames.length - 1] = patchPrompt(parent, { stage: "kind", replacing: true });
  return { frames };
}

function seededOptionalKeyList(frame) {
  const operation = getOperation(frame.opId);
  const source = frame.answers || {};
  return optionalFields(operation)
    .filter((field) => Object.prototype.hasOwnProperty.call(source, field.key))
    .map((field) => field.key);
}

// Optionals that do not yet have an answer on this pass. The checklist
// offers these; values that already exist are asked on their own first.
export function unansweredOptionalFields(frame) {
  const operation = getOperation(frame.opId);
  return optionalFields(operation).filter((field) => !Object.prototype.hasOwnProperty.call(frame.answers || {}, field.key));
}

// Walk the parameters again, with the current answers offered as the
// starting value of each question. Optional values that are already set
// are asked before the checklist of ones that are still empty.
export function restartPrompts(wizard) {
  return updateTop(wizard, (frame) => openNext({
    ...frame,
    seed: frame.answers,
    answers: {},
    cleared: [],
    picks: {},
    requiredIndex: 0,
    optionalsDone: false,
    optionalQueue: seededOptionalKeyList(frame),
    prompt: null,
  }));
}

// Leave the editor for the current value and pick a different kind.
export function replaceCurrentKind(wizard) {
  return updateTop(wizard, (frame) => patchPrompt(frame, { replacing: true }));
}

export function seededOptionalKeys(frame) {
  const operation = getOperation(frame.opId);
  const seed = frame.seed || {};
  return optionalFields(operation).filter((field) => Object.prototype.hasOwnProperty.call(seed, field.key)).map((field) => field.key);
}

export function keepCurrent(wizard) {
  return updateTop(wizard, (frame) => {
    if (!frame.prompt || frame.prompt.current === undefined) return frame;
    return acceptValue(frame, frame.prompt.current);
  });
}

export function confirmRefresh(wizard, refresh) {
  const frames = wizard.frames.slice();
  const top = { ...frames[frames.length - 1], refresh: !!refresh };
  if (frames.length === 1) {
    frames[0] = { ...top, phase: "review", prompt: null };
    return { frames };
  }
  const built = assemble(top);
  const parent = acceptValue(frames[frames.length - 2], built);
  return liftOutline(maybeDescend({ frames: [...frames.slice(0, -2), parent] }));
}

export function assemble(frame) {
  const operation = getOperation(frame.opId);
  if (!operation) throw new Error("Choose an operation first.");
  const attributes = { ...(frame.preserved || {}), ...(operation.fixed || {}) };
  for (const field of operation.fields) {
    if (!Object.prototype.hasOwnProperty.call(frame.answers, field.key)) continue;
    const raw = frame.answers[field.key];
    if (field.kind === "variables") {
      for (const variable of raw || []) attributes[variable.name] = variable.value;
      continue;
    }
    if (field.kind === "extras") {
      for (const row of raw || []) {
        if (!row.key || row.key === "name" || row.key === "operation") continue;
        attributes[row.key] = row.value;
      }
      continue;
    }
    if (field.kind === "table") {
      const table = {};
      for (const row of raw.rows || []) {
        if (String(row.key).trim()) table[String(row.key).trim()] = row.value;
      }
      if (raw.defaultValue !== "") table.default = raw.defaultValue;
      attributes.table = table;
      continue;
    }
    if (field.kind === "boolean") {
      attributes[field.key] = field.asString ? (raw ? "true" : "false") : !!raw;
      continue;
    }
    // preserve keeps an intentional blank, such as a Replace that deletes a match
    // or a Join separator of an empty string. Skipped optionals are simply absent.
    if (field.preserve) {
      attributes[field.key] = raw == null ? "" : raw;
      continue;
    }
    if (raw === "" || raw === undefined || raw === null) continue;
    attributes[field.key] = raw;
  }
  const body = {
    type: operation.type,
    // Only the saved transform carries this. Nested operations omit it.
    ...(frame.includeName && frame.refresh ? { requiresPeriodicRefresh: true } : {}),
    attributes,
  };
  if (frame.includeName) body.name = frame.name;
  return frame.includeName
    ? { name: body.name, type: body.type, ...(body.requiresPeriodicRefresh ? { requiresPeriodicRefresh: true } : {}), attributes: body.attributes }
    : body;
}

// Values to show or save while a question is still open. Seed keeps attribute
// values that have not been asked again yet. Answers override those. A list
// or nested operation in progress replaces the field it belongs to.
function previewAnswers(frame, childBody) {
  const answers = { ...(frame.seed || {}) };
  for (const key of frame.cleared || []) delete answers[key];
  Object.assign(answers, frame.answers || {});
  const prompt = frame.prompt;
  if (!prompt?.field) return answers;
  const key = prompt.field.key;
  if (prompt.type === "list") {
    const items = Array.isArray(prompt.items) ? prompt.items.slice() : [];
    if (childBody != null && Number.isInteger(prompt.replaceAt)) items.splice(prompt.replaceAt, 0, childBody);
    else if (prompt.stage === "literal" && Number.isInteger(prompt.replaceAt)) items.splice(prompt.replaceAt, 0, prompt.current);
    answers[key] = items;
    return answers;
  }
  if (prompt.type === "variables" && Array.isArray(prompt.items)) {
    answers[key] = prompt.items;
    return answers;
  }
  if (childBody != null && (prompt.stage === "nested" || prompt.field.kind === "value")) {
    answers[key] = childBody;
  }
  return answers;
}

// The whole transform, including nested operations that are open and the
// attribute values already stored on it. The root frame is what gets saved.
export function previewWizard(wizard) {
  let child = null;
  for (let i = wizard.frames.length - 1; i >= 0; i -= 1) {
    const frame = wizard.frames[i];
    child = assemble({ ...frame, answers: previewAnswers(frame, child) });
  }
  const root = wizard.frames[0];
  if (root?.editing && child && !root.refresh) child.requiresPeriodicRefresh = false;
  return child;
}

function phraseLiteral(value, { now = false } = {}) {
  const text = String(value ?? "");
  if (text === "") return "Empty text";
  if (/^\s+$/.test(text)) return text.length === 1 ? "A space" : `${text.length} spaces`;
  if (now && text === "now") return "The current date and time";
  return `“${text}”`;
}

function matchingOption(field, raw) {
  const text = String(raw ?? "").trim().toLowerCase();
  if (!text) return null;
  return (field.options || []).find((entry) => String(entry.value).trim().toLowerCase() === text) || null;
}

function phraseScalar(field, raw) {
  if (field.kind === "boolean") return raw ? "Yes" : "No";
  if (field.kind === "select") {
    const option = matchingOption(field, raw);
    return option ? option.label : phraseLiteral(raw);
  }
  if (field.kind === "number") return String(raw);
  if (field.kind === "text") return phraseLiteral(raw);
  if (raw === "") return "Empty text";
  return String(raw);
}

function isTransformNode(value) {
  return !!value && typeof value === "object" && !Array.isArray(value) && typeof value.type === "string";
}

function nodeForValue(value, { now = false, removable = false } = {}) {
  if (typeof value === "string") return { text: phraseLiteral(value, { now }) };
  if (typeof value === "number" || typeof value === "boolean") return { text: String(value) };
  if (isTransformNode(value)) {
    const nested = outlineTransform(value, { includeName: false });
    if (removable) nested.removable = true;
    return { nested };
  }
  if (value == null) return { text: "Empty" };
  return { text: JSON.stringify(value) };
}

function linesForField(field, raw) {
  const edit = { key: field.key };
  if (field.kind === "valueList") {
    return [{
      label: field.label,
      edit,
      ordered: true,
      children: (Array.isArray(raw) ? raw : []).map((item, index) => ({
        ...nodeForValue(item, {
          removable: isTransformNode(item) && raw.length > (field.min || 1),
        }),
        edit: { key: field.key, index },
      })),
    }];
  }
  if (field.kind === "value") {
    const node = nodeForValue(raw, { now: !!field.allowNow, removable: true });
    return [{ label: field.label, edit: { ...edit, descend: !!node.nested }, ...node }];
  }
  if (field.kind === "variables") {
    return [{
      label: field.label,
      edit,
      children: (Array.isArray(raw) ? raw : []).map((item) => ({
        label: `$${item.name}`,
        edit,
        ...nodeForValue(item.value),
      })),
    }];
  }
  if (field.kind === "table") {
    const rows = Array.isArray(raw?.rows) ? raw.rows : [];
    const children = rows.map((row) => ({ label: String(row.key), edit, ...nodeForValue(row.value) }));
    if (raw && raw.defaultValue !== "" && raw.defaultValue != null) {
      children.push({
        label: field.tableRole === "lookup" ? "Anything else" : "Default",
        edit,
        ...nodeForValue(raw.defaultValue),
      });
    }
    return [{ label: field.label, edit, children }];
  }
  if (field.kind === "patterns") {
    return [{
      label: field.label,
      edit,
      ordered: true,
      children: (Array.isArray(raw) ? raw : []).map((item) => ({ text: phraseLiteral(item), edit })),
    }];
  }
  if (field.kind === "extras") {
    return [{
      label: field.label,
      edit,
      children: (Array.isArray(raw) ? raw : []).map((row) => ({
        label: row.key,
        edit,
        ...nodeForValue(row.value),
      })),
    }];
  }
  return [{ label: field.label, text: phraseScalar(field, raw), edit }];
}

// Nested plain-English reading of one wizard frame. Nested transforms become
// child outlines, so a concatenation reads as a list of pieces rather than JSON.
export function outlineFrame(frame) {
  const operation = getOperation(frame?.opId);
  if (!operation) {
    return {
      title: "Transform",
      name: frame?.name || "",
      sentence: "Choose an operation to see this transform in plain English.",
      items: [],
    };
  }
  const answers = frame.answers || {};
  const items = [];
  let implicitInput = false;
  const specificMapping = operation.fields.some((field) => (
    field.key !== "input"
    && Object.prototype.hasOwnProperty.call(answers, field.key)
    && (field.kind === "identityAttribute" || field.kind === "source" || field.kind === "schemaAttr" || field.kind === "reference")
  ));
  for (const field of operation.fields) {
    if (!Object.prototype.hasOwnProperty.call(answers, field.key)) {
      if (field.kind === "value" && field.allowImplicit && !specificMapping) implicitInput = true;
      else if (field.required && (field.kind === "value" || field.kind === "valueList")) {
        items.push({ label: field.label, text: "Not set", edit: { key: field.key, implicit: true } });
      }
      continue;
    }
    items.push(...linesForField(field, answers[field.key]));
  }
  if (implicitInput) {
    const inputField = operation.fields.find((field) => field.kind === "value" && field.allowImplicit);
    items.unshift({
      text: "No input is set, so this uses the value the transform is mapped to.",
      ...(inputField ? { edit: { key: inputField.key, implicit: true } } : {}),
    });
  }
  for (const [key, value] of Object.entries(frame.preserved || {})) {
    const edit = { preserved: key };
    if (isTransformNode(value)) items.push({ label: key, edit, nested: outlineTransform(value, { includeName: false }) });
    else if (typeof value === "string") items.push({ label: key, edit, text: phraseLiteral(value) });
    else items.push({ label: key, edit, text: JSON.stringify(value) });
  }
  if (frame.includeName) {
    items.push({
      text: frame.refresh
        ? "Recalculate every evening during identity refresh."
        : "Recalculate only when an input changes.",
      edit: { refresh: true },
    });
  }
  return {
    title: operation.label,
    name: frame.name || "",
    sentence: operation.blurb,
    items,
  };
}

// Plain-English outline of a saved transform. Unknown operations return the
// same message outline edit shows, so the Outline tab can point at the JSON tab.
export function outlineTransform(transform, { includeName = true } = {}) {
  const parsed = includeName ? wizardFromTransform(transform) : frameFromTransform(transform, { includeName: false });
  const frame = parsed.frame || parsed.wizard?.frames?.[0];
  if (parsed.error || !frame) {
    return {
      title: transform?.name || transform?.type || "Transform",
      name: transform?.name || "",
      sentence: parsed.error,
      items: [],
    };
  }
  return outlineFrame(frame);
}

export function describeValue(value) {
  if (typeof value === "string") {
    if (value === "") return "(empty text)";
    if (value === "now") return "Current date and time";
    return value;
  }
  if (!value || typeof value !== "object") return String(value);
  const attrs = value.attributes || {};
  if (value.type === "identityAttribute") return `Identity attribute · ${attrs.name || "?"}`;
  if (value.type === "accountAttribute") return `Application attribute · ${attrs.sourceName || "?"} / ${attrs.attributeName || "?"}`;
  if (value.type === "reference") return `Existing transform · ${attrs.id || "?"}`;
  if (value.type === "rule" && attrs.operation) {
    const match = OPERATIONS.find((entry) => entry.type === "rule" && entry.fixed?.operation === attrs.operation);
    return match ? match.label : `Rule · ${attrs.operation}`;
  }
  const match = OPERATIONS.find((entry) => entry.type === value.type && !entry.fixed);
  return match ? match.label : (value.type || "Transform");
}

export function breadcrumb(wizard) {
  return wizard.frames.map((frame) => {
    if (!frame.opId) return frame.includeName ? "New transform" : "Nested transform";
    return getOperation(frame.opId).label;
  });
}
