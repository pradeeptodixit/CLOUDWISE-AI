import type { CostModelKey, DeploymentModelKey, ServiceModelKey } from "./types";

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(value: number, showDecimals = false): string {
  if (!Number.isFinite(value)) return "—";
  return showDecimals ? inrDecimalFormatter.format(value) : inrFormatter.format(Math.round(value));
}

export function formatNumber(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return "—";
  return value.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function safePercentDelta(current: number, baseline: number): number | null {
  if (!Number.isFinite(baseline) || baseline === 0) return null;
  return ((current - baseline) / baseline) * 100;
}

export function formatPercent(value: number | null, decimals = 1, showPlus = false): string {
  if (value === null || !Number.isFinite(value)) return "N/A";
  const prefix = showPlus && value > 0 ? "+" : "";
  return `${prefix}${value.toFixed(decimals)}%`;
}

export function getServiceModelLabel(key: ServiceModelKey): string {
  switch (key) {
    case "iaas":
      return "IaaS (Infrastructure as a Service)";
    case "paas":
      return "PaaS (Platform as a Service)";
    case "saas":
      return "SaaS (Software as a Service)";
  }
}

export function getCostModelLabel(key: CostModelKey): string {
  switch (key) {
    case "on_demand_iaas":
      return "On-Demand IaaS";
    case "reserved_iaas":
      return "Reserved IaaS (40% off)";
    case "paas":
      return "PaaS";
    case "saas":
      return "SaaS";
    case "on_premise":
      return "On-Premise";
  }
}

export function getDeploymentLabel(key: DeploymentModelKey): string {
  switch (key) {
    case "public":
      return "Public Cloud";
    case "private":
      return "Private Cloud";
    case "hybrid":
      return "Hybrid Cloud";
    case "community":
      return "Community Cloud";
  }
}

export function formatHour(hour: number): string {
  return `${hour.toString().padStart(2, "0")}:00`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}
