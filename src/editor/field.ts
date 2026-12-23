import { esc } from "../rendering/markup.ts";

export function field(
    label: string,
    key: string,
    value: unknown,
    type = "number",
    extra = "",
  ) {
    return `<label class="field">${label}<input data-field="${key}" type="${type}" value="${esc(value)}" ${type === "number" ? 'step="any"' : ""} ${extra}></label>`;
  }

