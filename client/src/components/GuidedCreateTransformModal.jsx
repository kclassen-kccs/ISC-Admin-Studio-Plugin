import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronLeft, ChevronUp, X } from "lucide-react";
import toast from "react-hot-toast";
import { createTransform, fetchAllPages, getSourceAccountSchema, listIdentityAttributes, listSources, updateTransform } from "../lib/sailpoint";
import {
  beginOutlineEdit,
  removeOutlineTransform,
  beginVariable,
  breadcrumb,
  chooseOptionals,
  chooseValueKind,
  completeBoolean,
  completeNumber,
  completePatterns,
  completeSelect,
  completeTable,
  completeText,
  confirmRefresh,
  currentFrame,
  describeValue,
  editAccountOpts,
  finishList,
  finishVariables,
  getOperation,
  initialWizard,
  outlineFrame,
  editCurrentValue,
  editListItem,
  keepCurrent,
  replaceCurrentKind,
  unansweredOptionalFields,
  wizardFromTransform,
  moveListItem,
  sortedOperations,
  pickFieldSource,
  pickIdentity,
  pickReference,
  pickSchemaAttribute,
  pickValueSource,
  removeListItem,
  removeVariable,
  replaceNested,
  skipCurrent,
  skipOptionals,
  startVariableName,
  submitAccountOpts,
  submitLiteral,
  submitName,
  valueKindChoices,
  variableNameError,
  pickOperation,
  previewWizard,
} from "../lib/transformGuide";
import { Input, OutlineButton, PrimaryButton, Spinner } from "./ui";
import { CodeBlock, highlightJson } from "./JsonEditor";
import { TransformOutline } from "./TransformOutline";

const DOCS = "https://developer.sailpoint.com/docs/extensibility/transforms/operations";

function valueStage(prompt) {
  if (!prompt) return null;
  if (prompt.type === "value") return prompt.stage;
  if (prompt.type === "list" && prompt.stage !== "menu") return prompt.stage;
  if (prompt.type === "variables" && prompt.stage !== "ask" && prompt.stage !== "name") return prompt.stage;
  return null;
}

function stepCopy(frame) {
  if (frame.phase === "name") {
    return {
      question: "What should this transform be called?",
      help: "This is the name Identity Security Cloud shows in the transform list. A nested transform is not given its own name.",
    };
  }
  if (frame.phase === "op") {
    return {
      question: frame.includeName
        ? "Which operation should this transform perform?"
        : "Which operation should this nested transform perform?",
      help: "You will be asked for every required parameter, then which optional ones to set.",
    };
  }
  if (frame.phase === "optionals") {
    return frame.editing
      ? {
        question: "Any other optional settings?",
        help: "Parameters that already have a value were asked first. Skip leaves those as you set them.",
      }
      : {
        question: "Any optional settings?",
        help: "Choose the ones to fill in. Anything you skip keeps Identity Security Cloud's default.",
      };
  }
  if (frame.phase === "refresh") {
    const operation = getOperation(frame.opId);
    return {
      question: "Re-evaluate this transform every evening?",
      help: `${operation?.blurb || "This operation is ready."} Yes sets requiresPeriodicRefresh so identity refresh recalculates it nightly.`,
    };
  }
  if (frame.phase === "review") {
    return frame.editing
      ? {
        question: "Save this transform?",
        help: "Outline is the transform in plain English. JSON is what will be saved. The name and operation stay the same.",
      }
      : {
        question: "Create this transform?",
        help: "Summary is the transform in plain English. JSON is what will be saved. Back returns to the last question.",
      };
  }
  const prompt = frame.prompt;
  const field = prompt?.field;
  if (!field) return { question: "Guided Create", help: "" };
  const stage = valueStage(prompt);
  if (stage === "literal") {
    return {
      question: "What is the literal text?",
      help: field.kind === "valueList"
        ? "Spaces count. A single space between two names is its own piece."
        : (field.literalDetail || "Enter the text this step should produce."),
    };
  }
  if (stage === "identity") {
    return { question: "Which identity attribute?", help: "Pick an attribute, or type a name that is not listed." };
  }
  if (stage === "source") {
    return { question: "Which source?", help: "The transform stores the source's display name. If that name changes later, the transform has to be updated." };
  }
  if (stage === "attr") {
    return {
      question: "Which account attribute?",
      help: prompt.source ? `Account attributes on ${prompt.source.name}.` : "The attribute name on that source.",
    };
  }
  if (stage === "accountOpts") {
    return {
      question: "Any options for which account to read?",
      help: "Skip this when one account is enough. Set these when the identity can have several accounts on the source.",
    };
  }
  if (stage === "reference") {
    return { question: "Which existing transform?", help: "The saved transform's name is stored as the reference id." };
  }
  if (prompt.type === "variables" && prompt.stage === "name") {
    return { question: "What is the variable's name?", help: "The template reads it with a dollar sign, for example $department." };
  }
  return { question: field.prompt, help: field.help };
}

export function GuidedCreateTransformModal({ onClose, onCreated, transforms = [], existing = null }) {
  const queryClient = useQueryClient();
  const [hist, setHist] = useState(() => {
    if (!existing) return { past: [], present: initialWizard(), error: null };
    const parsed = wizardFromTransform(existing);
    return { past: [], present: parsed.wizard || initialWizard(), error: parsed.error || null };
  });
  const wizard = hist.present;
  const frame = currentFrame(wizard);
  const prompt = frame.prompt;
  const stage = valueStage(prompt);

  const go = (updater) => {
    setHist(({ past, present }) => ({ past: [...past, present], present: updater(present) }));
  };
  const edit = (updater) => {
    setHist(({ past, present }) => ({ past, present: updater(present) }));
  };
  const back = () => {
    setHist(({ past, present }) => (past.length ? { past: past.slice(0, -1), present: past[past.length - 1] } : { past, present }));
  };

  const editingLeaf = stage === "kind" && prompt && !prompt.replacing && prompt.current && typeof prompt.current === "object";
  const needsIdentity = prompt?.type === "identity" || stage === "identity" || (editingLeaf && prompt.current.type === "identityAttribute");
  const needsSchema = prompt?.type === "schemaAttr" || stage === "attr";
  const pendingSourceName = prompt?.source?.name
    || (needsSchema ? (frame.answers?.sourceName || frame.seed?.sourceName || "") : "");
  const needsSources = prompt?.type === "source" || stage === "source" || needsSchema;

  const identities = useQuery({
    queryKey: ["guided-transform-identity-attributes"],
    queryFn: listIdentityAttributes,
    enabled: needsIdentity,
    staleTime: 60_000,
  });
  const sources = useQuery({
    queryKey: ["guided-transform-sources"],
    queryFn: () => fetchAllPages((page) => listSources(page)),
    enabled: needsSources,
    staleTime: 60_000,
  });
  const sourceId = (stage === "attr" ? prompt?.source?.id : frame.picks?.sourceId)
    || (sources.data || []).find((item) => item.name === pendingSourceName)?.id
    || null;
  const schema = useQuery({
    queryKey: ["guided-transform-schema", sourceId],
    queryFn: () => getSourceAccountSchema(sourceId),
    enabled: needsSchema && !!sourceId,
    staleTime: 60_000,
  });

  const save = useMutation({
    mutationFn: () => {
      const body = previewWizard(wizard);
      if (!existing) return createTransform(body);
      return updateTransform(existing.id, body);
    },
    onSuccess: (saved) => {
      toast.success(existing ? `Transform "${frame.name}" saved` : `Transform "${saved?.name || frame.name}" created`);
      queryClient.invalidateQueries({ queryKey: ["transforms"] });
      if (existing) queryClient.invalidateQueries({ queryKey: ["transform", existing.id] });
      onCreated?.(saved);
      onClose();
    },
    onError: (err) => toast.error(err.response?.data?.messages?.[0]?.text || err.response?.data?.error || err.message),
  });

  const nestedParent = wizard.frames.length > 1 ? wizard.frames[wizard.frames.length - 2] : null;
  const canReplaceNested = nestedParent?.prompt?.stage === "nested";
  const copy = stepCopy(frame);
  const trail = wizard.frames.length > 1 || frame.opId ? breadcrumb(wizard).join(" / ") : "";
  const scroller = useRef(null);
  const [view, setView] = useState("summary");
  const outlineHome = !!existing && wizard.frames.length === 1 && frame.phase === "review";
  const showTabs = !!frame.opId && !hist.error && (outlineHome || !existing);
  const jsonView = showTabs && view === "json";
  const fillJson = jsonView && !!existing;
  const phaseRef = useRef(frame.phase);
  useEffect(() => {
    if (frame.phase === "review" && phaseRef.current !== "review") setView("summary");
    phaseRef.current = frame.phase;
  }, [frame.phase]);
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [frame.phase, prompt?.type, prompt?.field?.key, prompt?.stage, view]);

  return (
    <div
      className="fixed inset-0 bg-black/30 z-30 flex items-end md:items-center justify-center"
      onClick={(e) => e.target === e.currentTarget && !save.isPending && onClose()}
    >
      <div className={`bg-white w-full md:mx-4 rounded-t-2xl md:rounded-2xl shadow-xl flex flex-col p-5 ${existing ? "max-w-6xl h-[94vh]" : "max-w-2xl max-h-[85vh]"}`}>
        <div className="flex-shrink-0">
        <div className="flex items-start justify-between gap-3 mb-1">
          <div className="flex items-start gap-2 min-w-0">
            {hist.past.length > 0 && (
              <button
                type="button"
                onClick={back}
                disabled={save.isPending}
                className="inline-flex items-center gap-1 text-base font-medium text-blue-600 hover:text-blue-800 flex-shrink-0"
              >
                <ChevronLeft size={24} />
                Back
              </button>
            )}
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-gray-900">{existing ? "Outline Edit" : "Guided Create"}</h2>
              {trail && !outlineHome && <p className="text-[11px] font-medium text-fuchsia-700 truncate mt-0.5">{trail}</p>}
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={save.isPending} className="text-gray-400 hover:text-gray-600 flex-shrink-0">
            <X size={18} />
          </button>
        </div>
        {existing && !hist.error && (
          <div className="flex gap-2 mt-3">
            <PrimaryButton className="!w-auto flex-1" loading={save.isPending} onClick={() => save.mutate()}>Save</PrimaryButton>
            <OutlineButton className="!w-auto flex-1" disabled={save.isPending} onClick={onClose}>Cancel</OutlineButton>
          </div>
        )}
        </div>

        <div ref={scroller} className={`flex-1 min-h-0 ${fillJson ? "flex flex-col overflow-hidden" : "overflow-y-auto"}`}>
        {hist.error ? (
          <div className="mt-3">
            <p className="text-sm text-gray-700">{hist.error}</p>
            <OutlineButton className="mt-3" onClick={onClose}>Close</OutlineButton>
          </div>
        ) : (
        <>
        {showTabs && <ViewTabs view={view} onChange={setView} summaryLabel={existing ? "Outline" : "Summary"} />}
        <div className={jsonView ? "hidden" : ""}>
        {outlineHome ? (
          <div className="mt-3">
            <p className="text-xs text-gray-500 mb-3">Click a line to edit it. Remove drops a nested transform. The name and operation stay the same.</p>
            <TransformOutline
              node={outlineFrame(frame)}
              onEdit={(path) => go((w) => beginOutlineEdit(w, path))}
              onRemove={(path) => go((w) => removeOutlineTransform(w, path))}
            />
          </div>
        ) : (
        <>
        <p className="text-sm font-medium text-gray-900 mt-3">{copy.question}</p>
        {copy.help && <p className="text-xs text-gray-400 mt-1 mb-3">{copy.help}</p>}
        {canReplaceNested && (
          <button type="button" onClick={() => go(replaceNested)} className="mb-3 text-xs text-blue-600 hover:underline">
            Use a different value instead
          </button>
        )}

        {frame.phase === "name" && (
          <NameStep
            existing={transforms}
            onContinue={(name) => go((w) => submitName(w, name))}
          />
        )}
        {frame.phase === "op" && (
          <OperationStep onPick={(id) => go((w) => pickOperation(w, id))} />
        )}
        {frame.phase === "optionals" && (
          <OptionalsStep
            fields={unansweredOptionalFields(frame)}
            onAnswer={(keys) => go((w) => chooseOptionals(w, keys))}
            onSkip={() => go(skipOptionals)}
          />
        )}
        {frame.phase === "refresh" && (
          <>
            {frame.editing && (
              <CurrentNote value={frame.refresh ? "Yes, every evening" : "No"} onKeep={() => go((w) => confirmRefresh(w, frame.refresh))} />
            )}
            <ChoiceList
              items={[
                { id: "no", label: "No", detail: "Only when an input changes. This is the default." },
                { id: "yes", label: "Yes, every evening", detail: "Sets requiresPeriodicRefresh." },
              ]}
              onPick={(id) => go((w) => confirmRefresh(w, id === "yes"))}
            />
          </>
        )}
        {frame.phase === "review" && !existing && (
          <ReviewStep
            frame={frame}
            duplicate={transforms.some((t) => t.name === frame.name)}
            pending={save.isPending}
            saveLabel="Create"
            onCreate={() => save.mutate()}
            onEdit={null}
            onStartOver={() => setHist({ past: [], present: initialWizard(), error: null })}
            onClose={onClose}
          />
        )}
        {frame.phase === "prompt" && (
          <PromptStep
            frame={frame}
            go={go}
            edit={edit}
            identities={identities}
            sources={sources}
            schema={schema}
            transforms={transforms}
          />
        )}
        </>
        )}
        </div>
        {jsonView && (
          <>
            <JsonPreview wizard={wizard} fill={fillJson} />
            {frame.phase === "review" && !existing && (
              <ReviewActions
                frame={frame}
                duplicate={transforms.some((t) => t.name === frame.name)}
                pending={save.isPending}
                saveLabel="Create"
                onCreate={() => save.mutate()}
                onEdit={null}
                onStartOver={() => setHist({ past: [], present: initialWizard(), error: null })}
                onClose={onClose}
              />
            )}
          </>
        )}
        </>
        )}
        </div>
      </div>
    </div>
  );
}

function NameStep({ existing, onContinue }) {
  const [name, setName] = useState("");
  const trimmed = name.trim();
  const duplicate = trimmed && existing.some((t) => t.name === trimmed);
  return (
    <div>
      <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Display Name" onKeyDown={(e) => e.key === "Enter" && trimmed && onContinue(trimmed)} />
      {duplicate && <p className="text-xs text-amber-700 mt-2">A transform named "{trimmed}" already exists. Identity Security Cloud will reject a duplicate name.</p>}
      <PrimaryButton className="mt-3" disabled={!trimmed} onClick={() => onContinue(trimmed)}>Continue</PrimaryButton>
    </div>
  );
}

function OperationStep({ onPick }) {
  const [query, setQuery] = useState("");
  const ops = sortedOperations(query);
  return (
    <div>
      <Input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search operations, such as concatenate" />
      <div className="mt-3 border border-gray-100 rounded-xl overflow-hidden max-h-[50vh] overflow-y-auto">
        {ops.length === 0 && <p className="text-xs text-gray-400 text-center py-6">No operations match that search.</p>}
        {ops.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => onPick(entry.id)}
            className="w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-gray-50 border-t border-gray-100 first:border-t-0"
          >
            <span className="min-w-0">
              <span className="block text-sm text-gray-900">{entry.label}</span>
              <span className="block text-xs text-gray-400 truncate">{entry.blurb}</span>
            </span>
            <span className="text-xs text-gray-400 font-mono flex-shrink-0">
              {entry.fixed?.operation || entry.type}
            </span>
          </button>
        ))}
      </div>
      <p className="text-[11px] text-gray-400 mt-2">
        Parameters follow the{" "}
        <a href={DOCS} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">transform operation reference</a>.
      </p>
    </div>
  );
}

function OptionalsStep({ fields, onAnswer, onSkip }) {
  const [picked, setPicked] = useState(() => new Set());
  const toggle = (key) => {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  return (
    <div>
      <div className="border border-gray-100 rounded-xl overflow-hidden divide-y divide-gray-100">
        {fields.map((field) => {
          const on = picked.has(field.key);
          return (
            <button
              key={field.key}
              type="button"
              onClick={() => toggle(field.key)}
              className={`w-full px-4 py-2.5 text-left ${on ? "bg-blue-50" : "hover:bg-gray-50"}`}
            >
              <span className="flex items-center gap-2">
                <span className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] ${on ? "bg-blue-600 border-blue-600 text-white" : "border-gray-300"}`}>{on ? "✓" : ""}</span>
                <span className="text-sm text-gray-900">{field.label}</span>
              </span>
              {field.help && <span className="block text-xs text-gray-400 mt-1 pl-6">{field.help}</span>}
            </button>
          );
        })}
      </div>
      <div className="flex gap-2 mt-3">
        <PrimaryButton className="!w-auto flex-1" disabled={picked.size === 0} onClick={() => onAnswer(fields.filter((field) => picked.has(field.key)).map((field) => field.key))}>
          Answer selected
        </PrimaryButton>
        <OutlineButton className="!w-auto flex-1" onClick={onSkip}>Skip optional settings</OutlineButton>
      </div>
    </div>
  );
}

function byLabel(a, b) {
  return String(a.label || a.value || "").localeCompare(String(b.label || b.value || ""), undefined, { sensitivity: "base", numeric: true });
}

function ChoiceList({ items, onPick }) {
  return (
    <div className="border border-gray-100 rounded-xl overflow-hidden divide-y divide-gray-100">
      {items.map((item) => (
        <button key={item.id} type="button" onClick={() => onPick(item.id)} className="w-full px-4 py-2.5 text-left hover:bg-gray-50">
          <span className="block text-sm text-gray-900">{item.label}</span>
          {item.detail && <span className="block text-xs text-gray-400">{item.detail}</span>}
        </button>
      ))}
    </div>
  );
}

function NameDropdown({ value, options, loading, error, placeholder, onContinue }) {
  const [selected, setSelected] = useState(value || "");
  const known = options.some((option) => option.value === selected);
  const choices = (known || !selected ? options : [{ value: selected, label: selected }, ...options]).slice().sort(byLabel);
  return (
    <div>
      {error && <p className="text-xs text-red-600 mb-2">{error.message}</p>}
      <select
        className="field-input w-full rounded-xl px-3 py-3 text-sm outline-none min-h-[44px] [color-scheme:light] dark:[color-scheme:dark]"
        value={choices.some((option) => option.value === selected) ? selected : ""}
        onChange={(e) => setSelected(e.target.value)}
      >
        <option value="">{loading ? "Loading…" : placeholder}</option>
        {choices.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
      <PrimaryButton className="mt-3" disabled={!selected || (loading && !known)} onClick={() => onContinue(selected)}>Continue</PrimaryButton>
    </div>
  );
}

function identityOptions(items) {
  return (items || []).map((item) => ({
    value: item.name,
    label: item.displayName && item.displayName !== item.name ? `${item.displayName} (${item.name})` : item.name,
  }));
}

function CurrentValueEditor({ prompt, go, identities, transforms }) {
  const current = prompt.current;
  const differentKind = (
    <button type="button" onClick={() => go(replaceCurrentKind)} className="mt-3 text-xs text-blue-600 hover:underline">
      Use a different kind of value
    </button>
  );
  if (typeof current === "string") {
    return (
      <div>
        <LiteralStep key={prompt.field.key} initial={current} onContinue={(text) => go((w) => submitLiteral(w, text))} />
        {differentKind}
      </div>
    );
  }
  if (current?.type === "identityAttribute") {
    return (
      <div>
        <NameDropdown
          key={prompt.field.key}
          value={current.attributes?.name || ""}
          options={identityOptions(identities.data)}
          loading={identities.isLoading}
          error={identities.error}
          placeholder="Choose an identity attribute"
          onContinue={(name) => go((w) => pickIdentity(w, name))}
        />
        {differentKind}
      </div>
    );
  }
  if (current?.type === "reference") {
    return (
      <div>
        <SearchPicker
          key={prompt.field.key}
          initialQuery={current.attributes?.id || ""}
          placeholder="Search transforms"
          items={transforms}
          match={(item, q) => `${item.name || ""} ${item.type || ""}`.toLowerCase().includes(q)}
          keyOf={(item) => item.id || item.name}
          allowCustom
          customLabel={(name) => `Reference “${name}”`}
          onPick={(item) => go((w) => pickReference(w, item.name))}
          onCustom={(name) => go((w) => pickReference(w, name))}
          render={(item) => (
            <>
              <span className="block text-sm text-gray-900">{item.name}</span>
              <span className="block text-xs text-gray-400 font-mono">{item.type}{item.internal ? " · internal" : ""}</span>
            </>
          )}
        />
        {differentKind}
      </div>
    );
  }
  if (prompt.outlineHold) {
    return (
      <div>
        <p className="text-xs text-gray-500 mb-2">Click a line inside this operation to change it, or replace the whole value.</p>
        {differentKind}
      </div>
    );
  }
  return (
    <div>
      <CurrentNote value={current} onKeep={() => go(keepCurrent)} />
      <PrimaryButton onClick={() => go(editCurrentValue)}>Edit this value</PrimaryButton>
      {differentKind}
    </div>
  );
}

function PromptStep({ frame, go, edit, identities, sources, schema, transforms }) {
  const prompt = frame.prompt;
  const stage = valueStage(prompt);
  const field = prompt.field;

  if (prompt.type === "list" && prompt.stage === "menu") {
    return (
      <div>
        {frame.focus === "outline" ? (
          <p className="text-xs text-gray-500 mb-2">Add, remove, or reorder. Done returns to the outline.</p>
        ) : prompt.items.some((item) => item && typeof item === "object") && (
          <p className="text-xs text-gray-500 mb-2">Edit a row to change that nested transform. Its parameters, including anything nested inside it, open next.</p>
        )}
        <ValueList items={prompt.items} min={field.min || 1} onRemove={(index) => go((w) => removeListItem(w, index))} onMove={(index, dir) => go((w) => moveListItem(w, index, dir))} onEdit={(index) => go((w) => editListItem(w, index))} />
        <p className="text-xs font-medium text-gray-500 mt-3 mb-1">Add a value</p>
        <ChoiceList items={valueKindChoices(field, { forList: true })} onPick={(id) => go((w) => chooseValueKind(w, id))} />
        <PrimaryButton className="mt-3" disabled={prompt.items.length < (field.min || 1)} onClick={() => go(finishList)}>
          Done adding values
        </PrimaryButton>
      </div>
    );
  }
  if (stage === "kind" && prompt.current !== undefined && !prompt.replacing) {
    return (
      <CurrentValueEditor
        prompt={prompt}
        go={go}
        identities={identities}
        transforms={transforms}
      />
    );
  }
  if (stage === "kind") {
    return (
      <>
        {prompt.current !== undefined && (
          <CurrentNote
            value={prompt.current}
            onKeep={() => go(keepCurrent)}
            onEdit={prompt.current && typeof prompt.current === "object" ? () => go(editCurrentValue) : null}
          />
        )}
        <ChoiceList items={valueKindChoices(field, { forList: false })} onPick={(id) => go((w) => chooseValueKind(w, id))} />
      </>
    );
  }
  if (stage === "literal") {
    return <LiteralStep key={field.key} initial={typeof prompt.current === "string" ? prompt.current : ""} onContinue={(text) => go((w) => submitLiteral(w, text))} />;
  }
  if (prompt.type === "identity" || stage === "identity") {
    return (
      <>
      <NameDropdown
        key={field.key}
        value={prompt.type === "identity" && typeof prompt.current === "string" ? prompt.current : ""}
        options={identityOptions(identities.data)}
        loading={identities.isLoading}
        error={identities.error}
        placeholder="Choose an identity attribute"
        onContinue={(name) => go((w) => pickIdentity(w, name))}
      />
      </>
    );
  }
  if (prompt.type === "source" || stage === "source") {
    return (
      <>
      <NameDropdown
        key={prompt.type === "source" ? field.key : "source"}
        value={prompt.type === "source" && typeof prompt.current === "string" ? prompt.current : (prompt.source?.name || "")}
        options={(sources.data || []).map((item) => ({ value: item.name, label: item.name }))}
        loading={sources.isLoading}
        error={sources.error}
        placeholder="Choose a source"
        onContinue={(name) => {
          const source = (sources.data || []).find((item) => item.name === name) || { id: null, name };
          go((w) => (prompt.type === "source" ? pickFieldSource(w, source) : pickValueSource(w, source)));
        }}
      />
      </>
    );
  }
  if (prompt.type === "schemaAttr" || stage === "attr") {
    const data = schema.data;
    return (
      <>
      <NameDropdown
        key={field?.key || "attribute"}
        value={prompt.type === "schemaAttr" && typeof prompt.current === "string" ? prompt.current : (prompt.attributeName || "")}
        options={(data?.attributes || []).map((item) => ({
          value: item.name,
          label: [
            item.name,
            item.name === data?.identityAttribute ? "account id" : "",
            item.name === data?.displayAttribute ? "display name" : "",
            item.isEntitlement ? "entitlement" : "",
          ].filter(Boolean).join(" · "),
        }))}
        loading={schema.isLoading}
        error={schema.error}
        placeholder={schema.isLoading ? "Loading account attributes…" : "Choose an account attribute"}
        onContinue={(name) => go((w) => pickSchemaAttribute(w, name))}
      />
      </>
    );
  }
  if (stage === "accountOpts") {
    return (
      <AccountOpts
        value={prompt.accountOpts}
        onChange={(next) => edit((w) => editAccountOpts(w, next))}
        onSkip={() => go((w) => submitAccountOpts(w, null))}
        onUse={(opts) => go((w) => submitAccountOpts(w, opts))}
      />
    );
  }
  if (prompt.type === "reference" || stage === "reference") {
    return (
      <>
      {prompt.type === "reference" && prompt.current !== undefined && <CurrentNote value={prompt.current} onKeep={() => go(keepCurrent)} />}
      <SearchPicker
        initialQuery={prompt.type === "reference" && typeof prompt.current === "string" ? prompt.current : ""}
        placeholder="Search transforms"
        items={transforms}
        match={(item, q) => `${item.name || ""} ${item.type || ""}`.toLowerCase().includes(q)}
        keyOf={(item) => item.id || item.name}
        allowCustom
        customLabel={(name) => `Reference “${name}”`}
        onPick={(item) => go((w) => pickReference(w, item.name))}
        onCustom={(name) => go((w) => pickReference(w, name))}
        render={(item) => (
          <>
            <span className="block text-sm text-gray-900">{item.name}</span>
            <span className="block text-xs text-gray-400 font-mono">{item.type}{item.internal ? " · internal" : ""}</span>
          </>
        )}
      />
      </>
    );
  }
  if (prompt.type === "text" || prompt.type === "number") {
    return (
      <TextAnswer
        initial={prompt.current}
        numeric={prompt.type === "number"}
        placeholder={field.placeholder || ""}
        allowEmpty={!!field.preserve}
        allowNegative={!!field.allowNegative}
        onContinue={(text) => go((w) => (prompt.type === "number" ? completeNumber(w, text) : completeText(w, text)))}
        onSkip={field.required ? null : () => go(skipCurrent)}
      />
    );
  }
  if (prompt.type === "boolean") {
    return (
      <>
        {typeof prompt.current === "boolean" && (
          <CurrentNote value={prompt.current ? "Yes" : "No"} onKeep={() => go((w) => completeBoolean(w, prompt.current))} />
        )}
        <ChoiceList
          items={[{ id: "yes", label: "Yes" }, { id: "no", label: "No" }]}
          onPick={(id) => go((w) => completeBoolean(w, id === "yes"))}
        />
      </>
    );
  }
  if (prompt.type === "select") {
    const current = prompt.current ?? frame.answers?.[field.key] ?? frame.seed?.[field.key];
    return (
      <SelectAnswer
        key={`${field.key}:${current ?? ""}`}
        field={field}
        initial={current}
        onPick={(value) => go((w) => completeSelect(w, value))}
        onSkip={field.required ? null : () => go(skipCurrent)}
      />
    );
  }
  if (prompt.type === "table" || prompt.type === "extras") {
    return (
      <TableAnswer
        initial={prompt.type === "extras" ? { rows: Array.isArray(prompt.current) ? prompt.current : [] } : prompt.current}
        lookup={field.tableRole === "lookup"}
        extras={prompt.type === "extras"}
        onContinue={(table) => go((w) => completeTable(w, table))}
        onSkip={field.required ? null : () => go(skipCurrent)}
      />
    );
  }
  if (prompt.type === "patterns") {
    return <PatternsAnswer initial={prompt.current} onContinue={(items) => go((w) => completePatterns(w, items))} />;
  }
  if (prompt.type === "variables" && prompt.stage === "ask") {
    return (
      <div>
        <ValueList items={(prompt.items || []).map((item) => item.value)} labels={prompt.items.map((item) => `$${item.name}`)} onRemove={(index) => go((w) => removeVariable(w, index))} />
        <div className="flex gap-2 mt-3">
          <PrimaryButton className="!w-auto flex-1" onClick={() => go(startVariableName)}>Add a variable</PrimaryButton>
          <OutlineButton className="!w-auto flex-1" onClick={() => go(finishVariables)}>Done</OutlineButton>
        </div>
      </div>
    );
  }
  if (prompt.type === "variables" && prompt.stage === "name") {
    return <VariableNameStep frame={frame} onContinue={(name) => go((w) => beginVariable(w, name))} />;
  }
  return null;
}

function ValueList({ items, labels, min, onRemove, onMove, onEdit }) {
  if (!items.length) {
    return <p className="text-xs text-gray-400">{min ? `None yet. Add at least ${min}.` : "None yet."}</p>;
  }
  return (
    <div className="border border-gray-100 rounded-xl overflow-hidden divide-y divide-gray-100">
      {items.map((item, index) => (
        <div key={`${index}-${describeValue(item)}`} className="flex items-center gap-2 px-3 py-2">
          <span className="text-xs text-gray-400 w-4">{index + 1}</span>
          <span className="text-sm text-gray-900 flex-1 min-w-0 truncate">
            {labels?.[index] ? <span className="font-mono text-fuchsia-800">{labels[index]} = </span> : null}
            {describeValue(item)}
          </span>
          {onEdit && item != null && !Array.isArray(item) && (
            <button type="button" title="Edit" onClick={() => onEdit(index)} className="text-sm font-medium text-blue-600 hover:underline flex-shrink-0">Edit</button>
          )}
          {onMove && (
            <>
              <button type="button" title="Move up" disabled={index === 0} onClick={() => onMove(index, -1)} className="text-gray-400 hover:text-gray-700 disabled:opacity-30"><ChevronUp size={16} /></button>
              <button type="button" title="Move down" disabled={index === items.length - 1} onClick={() => onMove(index, 1)} className="text-gray-400 hover:text-gray-700 disabled:opacity-30"><ChevronDown size={16} /></button>
            </>
          )}
          <button type="button" title="Remove" onClick={() => onRemove(index)} className="text-gray-400 hover:text-red-600"><X size={14} /></button>
        </div>
      ))}
    </div>
  );
}

function LiteralStep({ initial = "", onContinue }) {
  const [text, setText] = useState(initial);
  return (
    <div>
      <Input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Text" onKeyDown={(e) => e.key === "Enter" && onContinue(text)} />
      <PrimaryButton className="mt-3" onClick={() => onContinue(text)}>Continue</PrimaryButton>
    </div>
  );
}

function CurrentNote({ value, onKeep, onEdit }) {
  return (
    <div className="mb-3 border border-fuchsia-100 bg-fuchsia-50 rounded-xl px-3 py-2">
      <p className="text-xs text-fuchsia-900">Currently: {describeValue(value)}</p>
      <div className="flex gap-3 mt-1">
        {onKeep && (
          <button type="button" onClick={onKeep} className="text-sm text-blue-600 hover:underline">Keep this</button>
        )}
        {onEdit && (
          <button type="button" onClick={onEdit} className="text-sm text-blue-600 hover:underline">Change this transform</button>
        )}
      </div>
    </div>
  );
}

function TextAnswer({ initial, numeric, placeholder, allowEmpty, allowNegative, onContinue, onSkip }) {
  const [text, setText] = useState(initial == null ? "" : String(initial));
  const trimmed = text.trim();
  const numberOk = trimmed !== "" && Number.isInteger(Number(trimmed)) && (allowNegative || Number(trimmed) >= 0);
  const enabled = numeric ? numberOk : (allowEmpty || trimmed !== "");
  return (
    <div>
      <Input
        autoFocus
        value={text}
        inputMode={numeric ? "numeric" : "text"}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        onKeyDown={(e) => e.key === "Enter" && enabled && onContinue(text)}
      />
      <div className="flex gap-2 mt-3">
        <PrimaryButton className="!w-auto flex-1" disabled={!enabled} onClick={() => onContinue(text)}>Continue</PrimaryButton>
        {onSkip && <OutlineButton className="!w-auto flex-1" onClick={onSkip}>Skip</OutlineButton>}
      </div>
    </div>
  );
}

function OperatorSelect({ field, initial, onPick }) {
  const options = (field.options || []).slice().sort(byLabel);
  const current = options.find((entry) => String(entry.value).trim().toLowerCase() === String(initial ?? "").trim().toLowerCase());
  const [selected, setSelected] = useState(current ? current.value : "");
  const option = options.find((entry) => entry.value === selected);
  return (
    <div>
      <select
        className="field-input w-full rounded-xl px-3 py-3 text-sm outline-none min-h-[44px] [color-scheme:light] dark:[color-scheme:dark]"
        value={option ? selected : ""}
        onChange={(e) => setSelected(e.target.value)}
      >
        {!current && <option value="">Choose an operator</option>}
        {options.map((entry) => (
          <option key={entry.value} value={entry.value}>{entry.label}</option>
        ))}
      </select>
      {option?.detail && <p className="text-xs text-gray-500 mt-2">{option.detail}</p>}
      <PrimaryButton className="mt-3" disabled={!selected} onClick={() => onPick(selected)}>Continue</PrimaryButton>
    </div>
  );
}

function SelectAnswer({ field, initial, onPick, onSkip }) {
  const known = initial != null && (field.options || []).some((option) => option.value === initial);
  const [custom, setCustom] = useState(initial != null && !known);
  const [text, setText] = useState(initial != null && !known ? String(initial) : "");
  if (field.key === "operator") {
    return <OperatorSelect field={field} initial={initial} onPick={onPick} />;
  }
  if (custom) {
    return (
      <div>
        <Input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="M/d/yyyy" />
        <div className="flex gap-2 mt-3">
          <PrimaryButton className="!w-auto flex-1" disabled={!text.trim()} onClick={() => onPick(text.trim())}>Use this pattern</PrimaryButton>
          <OutlineButton className="!w-auto flex-1" onClick={() => setCustom(false)}>Back to built-in formats</OutlineButton>
        </div>
      </div>
    );
  }
  return (
    <div>
      {known && <CurrentNote value={field.options.find((option) => option.value === initial)?.label || initial} onKeep={() => onPick(initial)} />}
      <ChoiceList
        items={[
          ...field.options.slice().sort(byLabel).map((option) => ({ id: option.value, label: option.label, detail: option.detail })),
          ...(field.allowCustom ? [{ id: "__custom__", label: "Custom pattern", detail: "A Java SimpleDateFormat pattern" }] : []),
        ]}
        onPick={(id) => {
          if (id === "__custom__") setCustom(true);
          else onPick(id);
        }}
      />
      {onSkip && <OutlineButton className="mt-3" onClick={onSkip}>Skip</OutlineButton>}
    </div>
  );
}

function SearchPicker({ initialQuery = "", items, loading, error, placeholder, match, keyOf, render, onPick, allowCustom, onCustom, customLabel }) {
  const [query, setQuery] = useState(initialQuery);
  const q = query.trim().toLowerCase();
  const shown = q ? items.filter((item) => match(item, q)) : items;
  const exact = items.some((item) => (item.name || "").toLowerCase() === q || (item.displayName || "").toLowerCase() === q);
  return (
    <div>
      <Input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder} />
      <div className="mt-2 border border-gray-100 rounded-xl overflow-hidden max-h-[45vh] overflow-y-auto">
        {loading && <div className="flex justify-center py-4"><Spinner size={16} /></div>}
        {error && <p className="text-xs text-red-600 px-4 py-3">{error.message}</p>}
        {!loading && !error && shown.length === 0 && <p className="text-xs text-gray-400 text-center py-4">No matches.</p>}
        {shown.map((item) => (
          <button key={keyOf(item)} type="button" onClick={() => onPick(item)} className="w-full px-4 py-2.5 text-left hover:bg-gray-50 border-b border-gray-100 last:border-b-0">
            {render(item)}
          </button>
        ))}
      </div>
      {allowCustom && query.trim() && !exact && (
        <button type="button" onClick={() => onCustom(query.trim())} className="mt-2 text-sm text-blue-600 hover:underline">
          {customLabel ? customLabel(query.trim()) : `Use “${query.trim()}”`}
        </button>
      )}
    </div>
  );
}

function AccountOpts({ value, onChange, onSkip, onUse }) {
  const opts = value || { sortAttribute: "", sortDescending: false, returnFirst: false, filter: "", propertyFilter: "" };
  const set = (patch) => onChange({ ...opts, ...patch });
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="block text-xs font-medium text-gray-500 mb-1">Sort accounts by</span>
        <Input value={opts.sortAttribute} onChange={(e) => set({ sortAttribute: e.target.value })} placeholder="created" />
      </label>
      <label className="flex items-center gap-2 text-sm text-gray-800">
        <input type="checkbox" checked={!!opts.sortDescending} onChange={(e) => set({ sortDescending: e.target.checked })} />
        Newest account first
      </label>
      <label className="flex items-center gap-2 text-sm text-gray-800">
        <input type="checkbox" checked={!!opts.returnFirst} onChange={(e) => set({ returnFirst: e.target.checked })} />
        Return the first account even when the attribute is empty
      </label>
      <label className="block">
        <span className="block text-xs font-medium text-gray-500 mb-1">Account filter</span>
        <Input value={opts.filter} onChange={(e) => set({ filter: e.target.value })} placeholder='!(displayName.startsWith("SVC-"))' />
      </label>
      <label className="block">
        <span className="block text-xs font-medium text-gray-500 mb-1">Account property filter</span>
        <Input value={opts.propertyFilter} onChange={(e) => set({ propertyFilter: e.target.value })} placeholder='(status != "terminated")' />
      </label>
      <div className="flex gap-2">
        <PrimaryButton className="!w-auto flex-1" onClick={() => onUse(opts)}>Use these options</PrimaryButton>
        <OutlineButton className="!w-auto flex-1" onClick={onSkip}>Skip</OutlineButton>
      </div>
    </div>
  );
}

function TableAnswer({ initial, lookup, extras, onContinue, onSkip }) {
  const [rows, setRows] = useState(initial?.rows?.length ? initial.rows : [{ key: "", value: "" }]);
  const [fallback, setFallback] = useState(initial?.defaultValue ?? "");
  const keyLabel = extras ? "Attribute" : lookup ? "When the input is" : "Text to find";
  const valueLabel = extras ? "Value" : lookup ? "Return" : "Replace with";
  const update = (index, patch) => setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const ready = rows.some((row) => row.key.trim()) || (lookup && fallback !== "");
  return (
    <div>
      <div className="space-y-2">
        {rows.map((row, index) => (
          <div key={index} className="flex gap-2">
            <Input value={row.key} onChange={(e) => update(index, { key: e.target.value })} placeholder={keyLabel} />
            <Input value={typeof row.value === "string" ? row.value : describeValue(row.value)} onChange={(e) => update(index, { value: e.target.value })} placeholder={valueLabel} />
            <button type="button" title="Remove row" onClick={() => setRows((prev) => prev.filter((_, i) => i !== index))} className="text-gray-400 hover:text-red-600 px-1"><X size={14} /></button>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => setRows((prev) => [...prev, { key: "", value: "" }])} className="mt-2 text-sm text-blue-600 hover:underline">Add a row</button>
      {lookup && (
        <label className="block mt-3">
          <span className="block text-xs font-medium text-gray-500 mb-1">Default when nothing matches</span>
          <Input value={typeof fallback === "string" ? fallback : describeValue(fallback)} onChange={(e) => setFallback(e.target.value)} placeholder="Unknown" />
        </label>
      )}
      <div className="flex gap-2 mt-3">
        <PrimaryButton className="!w-auto flex-1" disabled={!ready} onClick={() => onContinue({ rows, defaultValue: fallback })}>Continue</PrimaryButton>
        {onSkip && <OutlineButton className="!w-auto flex-1" onClick={onSkip}>Skip</OutlineButton>}
      </div>
    </div>
  );
}

function PatternsAnswer({ initial, onContinue }) {
  const [items, setItems] = useState(Array.isArray(initial) ? initial : []);
  const [draft, setDraft] = useState("");
  const add = () => {
    if (draft === "") return;
    setItems((prev) => [...prev, draft]);
    setDraft("");
  };
  return (
    <div>
      {items.length > 0 && (
        <div className="border border-gray-100 rounded-xl overflow-hidden divide-y divide-gray-100 mb-2">
          {items.map((item, index) => (
            <div key={`${index}-${item}`} className="flex items-center gap-2 px-3 py-2">
              <span className="text-xs text-gray-400 w-4">{index + 1}</span>
              <span className="text-sm font-mono text-gray-900 flex-1 min-w-0 truncate">{item}</span>
              <button type="button" title="Remove" onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))} className="text-gray-400 hover:text-red-600"><X size={14} /></button>
            </div>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="$fi.$ln${uniqueCounter}" onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())} />
        <OutlineButton className="!w-auto" onClick={add} disabled={draft === ""}>Add</OutlineButton>
      </div>
      <PrimaryButton className="mt-3" disabled={items.length === 0} onClick={() => onContinue(items)}>Done</PrimaryButton>
    </div>
  );
}

function VariableNameStep({ frame, onContinue }) {
  const [name, setName] = useState("");
  const error = name.trim() ? variableNameError(frame, name) : null;
  return (
    <div>
      <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="department" onKeyDown={(e) => e.key === "Enter" && name.trim() && !error && onContinue(name.trim())} />
      {error && <p className="text-xs text-red-600 mt-2">{error}</p>}
      <PrimaryButton className="mt-3" disabled={!name.trim() || !!error} onClick={() => onContinue(name.trim())}>Continue</PrimaryButton>
    </div>
  );
}

function ViewTabs({ view, onChange, summaryLabel = "Summary" }) {
  return (
    <div className="flex gap-1 mt-3">
      {[["summary", summaryLabel], ["json", "JSON"]].map(([id, label]) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          className={`px-3 py-1.5 rounded-full text-xs font-medium ${
            view === id ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function JsonPreview({ wizard, fill = false }) {
  let text = "";
  let note = "";
  try {
    text = JSON.stringify(previewWizard(wizard), null, 2);
  } catch (err) {
    note = err.message;
  }
  if (note) return <p className="text-sm text-gray-500 mt-3">{note}</p>;
  return (
    <div className={`mt-3 min-h-0 ${fill ? "flex flex-1 flex-col" : ""}`}>
      <CodeBlock
        text={text}
        highlight={highlightJson}
        className={fill ? "flex-1 min-h-0" : "max-h-[40vh]"}
      />
    </div>
  );
}

function ReviewActions({ frame, duplicate, pending, saveLabel, onCreate, onEdit, onStartOver, onClose }) {
  return (
    <>
      {duplicate && <p className="text-xs text-amber-700 mt-2">A transform named "{frame.name}" already exists.</p>}
      <div className="flex gap-2 mt-3">
        <PrimaryButton className="!w-auto flex-1" loading={pending} onClick={onCreate}>{saveLabel}</PrimaryButton>
        <OutlineButton className="!w-auto flex-1" disabled={pending} onClick={onClose}>Cancel</OutlineButton>
      </div>
      {onEdit ? (
        <button type="button" onClick={onEdit} disabled={pending} className="mt-3 text-xs text-blue-600 hover:underline">Change parameters</button>
      ) : (
        <button type="button" onClick={onStartOver} disabled={pending} className="mt-3 text-xs text-gray-400 hover:text-gray-600">Start over</button>
      )}
    </>
  );
}

function ReviewStep({ frame, hideActions, duplicate, pending, saveLabel, onCreate, onEdit, onStartOver, onClose }) {
  return (
    <div>
      <TransformOutline node={outlineFrame(frame)} />
      {hideActions ? (
        onEdit && <button type="button" onClick={onEdit} disabled={pending} className="mt-3 text-xs text-blue-600 hover:underline">Change parameters</button>
      ) : (
        <ReviewActions
          frame={frame}
          duplicate={duplicate}
          pending={pending}
          saveLabel={saveLabel}
          onCreate={onCreate}
          onEdit={onEdit}
          onStartOver={onStartOver}
          onClose={onClose}
        />
      )}
    </div>
  );
}
