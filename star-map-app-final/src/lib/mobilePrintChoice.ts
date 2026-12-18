import type { PrintVariant } from "./pricing";

export type MobilePrintChoice = {
  variant: PrintVariant;
  includeDigitalAddOn: boolean;
  includeCardAddOn?: boolean;
};

export function mobilePrintChoice(
  variant: PrintVariant | null,
  hd: string | null,
  latest: MobilePrintChoice | null,
  appMode: boolean,
): MobilePrintChoice | null {
  if (latest && !(appMode && latest.includeDigitalAddOn)) return latest;
  if (!variant) return null;
  return {
    variant,
    includeDigitalAddOn: variant === "poster_framed" && !appMode && /^(1|true|yes)$/i.test(hd ?? ""),
  };
}

// Keep the original row object, including its country and margin restrictions.
export function primaryMobilePrintRow<T extends MobilePrintChoice & { recommended?: boolean }>(
  rows: readonly T[],
  choice: MobilePrintChoice | null,
): T | null {
  const selected = choice && rows.find((row) =>
    row.variant === choice.variant &&
    row.includeDigitalAddOn === choice.includeDigitalAddOn &&
    Boolean(row.includeCardAddOn) === Boolean(choice.includeCardAddOn)
  );
  return selected || rows.find((row) => row.recommended) || rows[0] || null;
}
