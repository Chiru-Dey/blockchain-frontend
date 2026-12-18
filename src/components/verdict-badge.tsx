import { Badge } from "@/components/ui/badge";
import { ShieldCheck, ShieldAlert, ShieldX, ShieldQuestion } from "lucide-react";

interface VerdictBadgeProps {
  status: "GENUINE" | "TAMPERED" | "SUSPICIOUS" | "UNKNOWN";
}

export function VerdictBadge({ status }: VerdictBadgeProps) {
  const config = {
    GENUINE: { color: "bg-emerald-100 text-emerald-800 border-emerald-200", icon: ShieldCheck, label: "Genuine Product" },
    TAMPERED: { color: "bg-red-100 text-red-800 border-red-200", icon: ShieldX, label: "Tamper Detected" },
    SUSPICIOUS: { color: "bg-amber-100 text-amber-800 border-amber-200", icon: ShieldAlert, label: "Suspicious Activity" },
    UNKNOWN: { color: "bg-slate-100 text-slate-800 border-slate-200", icon: ShieldQuestion, label: "Verification Unavailable" },
  };

  const current = config[status] || config.UNKNOWN;
  const Icon = current.icon;

  return (
    <div className={`flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-bold ${current.color}`}>
      <Icon className="h-5 w-5" />
      {current.label}
    </div>
  );
}