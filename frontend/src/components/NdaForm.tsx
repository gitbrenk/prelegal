"use client";

import { useId, useState, type ReactNode } from "react";
import { MAX_YEARS, MIN_YEARS, type NdaFormData, type Party } from "@/lib/nda";

const controlClass =
  "rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-xs focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 focus:outline-none";

function Fieldset({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-4 rounded-lg border border-zinc-200 bg-white p-5">
      <legend className="px-1 text-sm font-semibold text-zinc-900">{legend}</legend>
      {children}
    </fieldset>
  );
}

/**
 * A labelled text input, or a textarea when `rows` is given. The hint is linked
 * with aria-describedby, so it is not read as part of the field's name.
 */
function TextField({
  label,
  hint,
  value,
  onChange,
  rows,
  type = "text",
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  type?: "text" | "date";
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const props = {
    id,
    value,
    className: `${controlClass} w-full`,
    "aria-describedby": hint ? hintId : undefined,
  };
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium text-zinc-800">
        {label}
      </label>
      {rows ? (
        <textarea {...props} rows={rows} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input {...props} type={type} onChange={(e) => onChange(e.target.value)} />
      )}
      {hint && (
        <p id={hintId} className="text-xs text-zinc-500">
          {hint}
        </p>
      )}
    </div>
  );
}

function RadioGroup({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-medium text-zinc-800">{legend}</legend>
      {children}
    </fieldset>
  );
}

/** A radio option. `extra` (e.g. a years input) sits beside the label, not inside it. */
function RadioOption({
  name,
  label,
  checked,
  onSelect,
  extra,
}: {
  name: string;
  label: string;
  checked: boolean;
  onSelect: () => void;
  extra?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-2 text-sm text-zinc-800">
      <label className="flex items-center gap-2">
        <input type="radio" name={name} checked={checked} onChange={onSelect} />
        {label}
      </label>
      {extra}
    </div>
  );
}

/**
 * A number of years. The text can be cleared while typing; only whole numbers
 * from MIN_YEARS to MAX_YEARS reach the form, and leaving the field restores
 * the last valid value.
 */
function YearsInput({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  disabled: boolean;
  onChange: (years: number) => void;
}) {
  const [text, setText] = useState(String(value));
  return (
    <span className="flex items-center gap-2">
      <input
        type="number"
        inputMode="numeric"
        min={MIN_YEARS}
        max={MAX_YEARS}
        aria-label={label}
        className={`${controlClass} w-16 py-1 disabled:bg-zinc-100 disabled:text-zinc-400`}
        value={text}
        disabled={disabled}
        onChange={(e) => {
          setText(e.target.value);
          const years = Number(e.target.value);
          if (Number.isInteger(years) && years >= MIN_YEARS && years <= MAX_YEARS) onChange(years);
        }}
        onBlur={() => setText(String(value))}
      />
      year(s)
    </span>
  );
}

function PartyFields({
  legend,
  party,
  onChange,
}: {
  legend: string;
  party: Party;
  onChange: (party: Party) => void;
}) {
  const set = (key: keyof Party) => (value: string) => onChange({ ...party, [key]: value });
  return (
    <Fieldset legend={legend}>
      <TextField label="Company" value={party.company} onChange={set("company")} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Signatory name" value={party.name} onChange={set("name")} />
        <TextField label="Title" value={party.title} onChange={set("title")} />
      </div>
      <TextField
        label="Notice address"
        hint="An email or postal address for legal notices."
        rows={2}
        value={party.noticeAddress}
        onChange={set("noticeAddress")}
      />
    </Fieldset>
  );
}

/** The key information for the Mutual NDA cover page. */
export function NdaForm({
  data,
  onChange,
}: {
  data: NdaFormData;
  onChange: (data: NdaFormData) => void;
}) {
  const update =
    <K extends keyof NdaFormData>(key: K) =>
    (value: NdaFormData[K]) =>
      onChange({ ...data, [key]: value });
  const { mndaTerm, confidentialityTerm } = data;
  // Keep the chosen number of years when switching away from and back to that option.
  const [mndaYears, setMndaYears] = useState(mndaTerm.kind === "expires" ? mndaTerm.years : MIN_YEARS);
  const [confidentialityYears, setConfidentialityYears] = useState(
    confidentialityTerm.kind === "years" ? confidentialityTerm.years : MIN_YEARS,
  );

  return (
    <form className="space-y-5" onSubmit={(e) => e.preventDefault()}>
      <Fieldset legend="Agreement">
        <TextField
          label="Purpose"
          hint="How Confidential Information may be used."
          rows={3}
          value={data.purpose}
          onChange={update("purpose")}
        />
        <TextField
          label="Effective date"
          type="date"
          value={data.effectiveDate}
          onChange={update("effectiveDate")}
        />

        <RadioGroup legend="MNDA term">
          <RadioOption
            name="mndaTerm"
            label="Expires after"
            checked={mndaTerm.kind === "expires"}
            onSelect={() => update("mndaTerm")({ kind: "expires", years: mndaYears })}
            extra={
              <YearsInput
                label="MNDA term in years"
                value={mndaYears}
                disabled={mndaTerm.kind !== "expires"}
                onChange={(years) => {
                  setMndaYears(years);
                  update("mndaTerm")({ kind: "expires", years });
                }}
              />
            }
          />
          <RadioOption
            name="mndaTerm"
            label="Continues until terminated"
            checked={mndaTerm.kind === "until-terminated"}
            onSelect={() => update("mndaTerm")({ kind: "until-terminated" })}
          />
        </RadioGroup>

        <RadioGroup legend="Term of confidentiality">
          <RadioOption
            name="confidentialityTerm"
            label="Protected for"
            checked={confidentialityTerm.kind === "years"}
            onSelect={() => update("confidentialityTerm")({ kind: "years", years: confidentialityYears })}
            extra={
              <YearsInput
                label="Term of confidentiality in years"
                value={confidentialityYears}
                disabled={confidentialityTerm.kind !== "years"}
                onChange={(years) => {
                  setConfidentialityYears(years);
                  update("confidentialityTerm")({ kind: "years", years });
                }}
              />
            }
          />
          <RadioOption
            name="confidentialityTerm"
            label="In perpetuity"
            checked={confidentialityTerm.kind === "perpetual"}
            onSelect={() => update("confidentialityTerm")({ kind: "perpetual" })}
          />
        </RadioGroup>

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Governing law"
            hint="State, e.g. Delaware."
            value={data.governingLaw}
            onChange={update("governingLaw")}
          />
          <TextField
            label="Jurisdiction"
            hint="e.g. New Castle, DE."
            value={data.jurisdiction}
            onChange={update("jurisdiction")}
          />
        </div>
        <TextField
          label="Modifications"
          hint="Optional changes to the standard terms."
          rows={2}
          value={data.modifications}
          onChange={update("modifications")}
        />
      </Fieldset>

      <PartyFields legend="Party 1" party={data.party1} onChange={update("party1")} />
      <PartyFields legend="Party 2" party={data.party2} onChange={update("party2")} />
    </form>
  );
}
