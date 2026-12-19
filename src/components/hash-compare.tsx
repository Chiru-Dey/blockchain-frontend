import { CheckCircle2, XCircle, HelpCircle } from "lucide-react";

interface HashCompareProps {
  stored?: string;
  onChain?: string;
}

const norm = (h?: string) => (h ? h.replace(/^0x/i, "").toLowerCase() : "");

export function HashCompare({ stored, onChain }: HashCompareProps) {
  const available = !!stored && !!onChain;
  const matches = available && norm(stored) === norm(onChain);

  const Icon = !available ? HelpCircle : matches ? CheckCircle2 : XCircle;
  const color = !available ? "text-slate-400" : matches ? "text-emerald-600" : "text-red-600";
  const label = !available
    ? "Anchor unavailable"
    : matches
      ? "Hashes match"
      : "Hash mismatch";

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-sm font-medium">
        <Icon className={`h-4 w-4 ${color}`} />
        {label}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs font-mono">
        <div className="p-2 bg-slate-50 rounded border">
          <p className="text-slate-500 mb-1">Database Record</p>
          <p className="truncate" title={stored}>
            {stored ?? "—"}
          </p>
        </div>
        <div className="p-2 bg-slate-50 rounded border">
          <p className="text-slate-500 mb-1">On-Chain Anchor</p>
          <p className="truncate" title={onChain}>
            {onChain ?? "Unavailable"}
          </p>
        </div>
      </div>
    </div>
  );
}