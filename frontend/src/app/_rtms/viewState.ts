// The view (filters, page, open category and that page's own filters) is kept for the browser tab, so a
// reload comes back to the same view; a new visit opens on the defaults (FPA, This Month).
// sessionStorage can be missing or blocked (private windows, previews), so every access is guarded,
// and anything read back is checked before it is used.
import { DateRange, DEFAULT_PLAN_TYPES, Filters, PLAN_TYPES, RANGE_PRESETS } from "./data";
import type { Tab } from "./TopBar";

const MAIN_KEY = "rtms.view.v1";
const CATEGORY_KEY = "rtms.categoryView.v1";

export interface MainView {
  filters: Filters;
  tab: Tab;
  category: string | null; // the category page that is open, if any
}

export interface CategoryView {
  category: string;
  tab: Tab;
  planType: string[];
  supplier: string[];
  stage: string[];
  range: DateRange;
}

function read(key: string): unknown {
  try {
    if (typeof window === "undefined") return null;
    const s = window.sessionStorage.getItem(key);
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: the view just is not kept */
  }
}

const strings = (v: unknown): string[] | null => (Array.isArray(v) && v.every((x) => typeof x === "string") ? v : null);
const tabOf = (v: unknown): Tab | null => (v === "status" || v === "timeline" ? v : null);
const optionalNumber = (v: unknown) => v === undefined || (typeof v === "number" && Number.isFinite(v));

function rangeOf(v: unknown): DateRange | null {
  const r = v as Partial<DateRange> | null;
  if (!r || typeof r !== "object") return null;
  if (r.preset === "custom") return optionalNumber(r.from) && optionalNumber(r.to) ? { preset: "custom", from: r.from, to: r.to } : null;
  return RANGE_PRESETS.some((p) => p.id === r.preset) ? { preset: r.preset as DateRange["preset"] } : null;
}

// MP / FPA only, and never none (the Plan Type filter keeps at least one ticked)
function planTypesOf(v: unknown): string[] | null {
  const picked = strings(v)?.filter((t) => (PLAN_TYPES as readonly string[]).includes(t));
  return picked?.length ? PLAN_TYPES.filter((t) => picked.includes(t)) : null;
}

export function loadMainView(): MainView | null {
  const v = read(MAIN_KEY) as { filters?: Record<string, unknown>; tab?: unknown; category?: unknown } | null;
  const f = v?.filters;
  if (!v || !f) return null;
  const category = strings(f.category);
  const supplier = strings(f.supplier);
  const stage = strings(f.stage);
  const range = rangeOf(f.range);
  if (!category || !supplier || !stage || !range) return null;
  return {
    filters: { category, planType: planTypesOf(f.planType) ?? DEFAULT_PLAN_TYPES, supplier, stage, range },
    tab: tabOf(v.tab) ?? "status",
    category: typeof v.category === "string" ? v.category : null,
  };
}

export const saveMainView = (v: MainView) => write(MAIN_KEY, v);

// The saved filters of a category page, only when it is that category's
export function loadCategoryView(category: string): CategoryView | null {
  const v = read(CATEGORY_KEY) as Record<string, unknown> | null;
  if (!v || v.category !== category) return null;
  const supplier = strings(v.supplier);
  const stage = strings(v.stage);
  const range = rangeOf(v.range);
  const planType = planTypesOf(v.planType);
  if (!supplier || !stage || !range || !planType) return null;
  return { category, tab: tabOf(v.tab) ?? "status", planType, supplier, stage, range };
}

export const saveCategoryView = (v: CategoryView) => write(CATEGORY_KEY, v);

// Leaving a category page (or switching to another) starts the next one fresh from the overview's filters
export function clearCategoryView() {
  try {
    window.sessionStorage.removeItem(CATEGORY_KEY);
  } catch {
    /* nothing to clear */
  }
}
