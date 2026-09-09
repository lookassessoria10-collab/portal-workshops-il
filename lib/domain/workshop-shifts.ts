export const BOTH_SHIFTS_LABEL = "Ambos os turnos";

export type WorkshopShiftOption = {
  label: string;
  capacity: number | null;
  isActive: boolean;
};

export function parseWorkshopShiftOptions(input?: string | null): WorkshopShiftOption[] {
  const seen = new Set<string>();

  return (input ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [rawLabel, rawCapacity] = line.split("|").map((part) => part.trim());
      const capacity = rawCapacity ? Number.parseInt(rawCapacity.replace(/\D/g, ""), 10) : Number.NaN;
      return {
        label: rawLabel,
        capacity: Number.isFinite(capacity) && capacity > 0 ? capacity : null,
        isActive: true
      };
    })
    .filter((option) => {
      const key = option.label.toLowerCase();
      if (!option.label || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export function normalizeWorkshopShiftOptions(value: unknown): WorkshopShiftOption[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((option) => {
      if (typeof option === "string") {
        return { label: option.trim(), capacity: null, isActive: true };
      }
      if (option && typeof option === "object" && "label" in option) {
        const data = option as { label?: unknown; capacity?: unknown; seats?: unknown; isActive?: unknown };
        const label = String(data.label ?? "").trim();
        const rawCapacity = data.capacity ?? data.seats;
        const capacity = typeof rawCapacity === "number"
          ? rawCapacity
          : Number.parseInt(String(rawCapacity ?? "").replace(/\D/g, ""), 10);
        return {
          label,
          capacity: Number.isFinite(capacity) && capacity > 0 ? capacity : null,
          isActive: data.isActive !== false
        };
      }
      return { label: "", capacity: null, isActive: false };
    })
    .filter((option) => option.label);
}

export function getActiveWorkshopShiftOptions(enabled: boolean | null | undefined, value: unknown) {
  if (!enabled) return [];
  const options = normalizeWorkshopShiftOptions(value).filter((option) => option.isActive && option.label !== BOTH_SHIFTS_LABEL);
  if (options.length !== 2) return options;
  return [...options, { label: BOTH_SHIFTS_LABEL, capacity: null, isActive: true }];
}

export function getActiveWorkshopShiftLabels(enabled: boolean | null | undefined, value: unknown) {
  return getActiveWorkshopShiftOptions(enabled, value).map((option) => option.label);
}

export function findWorkshopShiftOption(
  enabled: boolean | null | undefined,
  value: unknown,
  label?: string | null
) {
  const normalizedLabel = label?.trim().toLowerCase();
  if (!normalizedLabel) return null;
  return getActiveWorkshopShiftOptions(enabled, value).find(
    (option) => option.label.toLowerCase() === normalizedLabel
  ) ?? null;
}
// A combined registration consumes a place in each physical shift.
export function getSelectedWorkshopShifts(enabled: boolean | null | undefined, value: unknown, label?: string | null) {
  const selected = findWorkshopShiftOption(enabled, value, label);
  if (!selected) return [];
  return selected.label === BOTH_SHIFTS_LABEL
    ? getActiveWorkshopShiftOptions(enabled, value).filter((option) => option.label !== BOTH_SHIFTS_LABEL)
    : [selected];
}

export function getShiftOccupancyLabels(label: string) {
  return label === BOTH_SHIFTS_LABEL ? [label] : [label, BOTH_SHIFTS_LABEL];
}
