import { CheckCircle2, XCircle } from "lucide-react";

interface HashCompareProps {
  stored: string;
  onChain: string;
  matches: boolean;
}

export function HashCompare({ stored, onChain, matches }: HashCompareProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-sm font-medium">
        {matches ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-red-600" />}
        Blockchain Integrity Check
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs font-mono">
        <div className="p-2 bg-slate-50 rounded border">
          <p className="text-slate-500 mb-1">Database Record</p>
          <p className="truncate" title={stored}>{stored}</p>
        </div>
        <div className="p-2 bg-slate-50 rounded border">
          <p className="text-slate-500 mb-1">On-Chain Anchor</p>
          <p className="truncate" title={onChain}>{onChain}</p>
        </div>
      </div>
    </div>
  );
}