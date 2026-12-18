"use client";

import { Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useParams } from "next/navigation";
import { VerdictBadge } from "@/components/verdict-badge";
import { HashCompare } from "@/components/hash-compare";
import { Loader2, AlertTriangle, Info, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const FLAG_DESCRIPTIONS: Record<string, string> = {
  HASH_MISMATCH: "The database record does not match the immutable blockchain anchor. The data may have been altered.",
  PREMATURE_SCAN: "This product was scanned before reaching the final retail stage.",
  CLONED_QR: "This QR code has been scanned excessively from multiple locations, suggesting it was copied.",
  IMPOSSIBLE_GEO_JUMP: "Scans occurred in distant locations within an impossible timeframe.",
  NO_CUSTODY_HISTORY: "No custody transfer events have been recorded for this product.",
};

// 1. Extract the logic that uses useParams into a separate component
function VerifyContent() {
  const { id } = useParams();
  
  const { data, isLoading, error } = useQuery({
    queryKey: ["verify", id],
    queryFn: () => api.verify(id as string),
    refetchInterval: 5000,
  });

  if (isLoading) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
    </div>
  );

  if (error || !data) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <Card className="max-w-md w-full mx-4">
        <CardContent className="p-6 text-center">
          <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold mb-2">Verification Failed</h2>
          <p className="text-slate-600">Could not retrieve product data. Please check the URL and try again.</p>
        </CardContent>
      </Card>
    </div>
  );

  const { status, product, flags, chain_verified, scan_count_last_hour } = data;

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        
        <div className="text-center space-y-4">
          <VerdictBadge status={status} />
          <h1 className="text-3xl font-bold text-slate-900">{product.name}</h1>
          <p className="text-lg text-slate-600">{product.brand}</p>
        </div>

        <Card>
          <CardHeader><CardTitle>Product Information</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {Object.entries(product.attributes || {}).map(([key, value]) => (
              <div key={key} className="flex justify-between text-sm">
                <span className="text-slate-500 capitalize">{key}:</span>
                <span className="font-medium">{value as string}</span>
              </div>
            ))}
            <div className="flex justify-between text-sm pt-2 border-t">
              <span className="text-slate-500">Scans last hour:</span>
              <span className="font-medium flex items-center gap-1">
                <Clock className="h-3 w-3" /> {scan_count_last_hour}
              </span>
            </div>
          </CardContent>
        </Card>

        {chain_verified && (
          <Card>
            <CardHeader><CardTitle>Blockchain Verification</CardTitle></CardHeader>
            <CardContent>
              <HashCompare 
                stored={product.data_hash} 
                onChain={product.on_chain_hash || "Loading..."} 
                matches={status !== "TAMPERED"} 
              />
            </CardContent>
          </Card>
        )}

        {flags && flags.length > 0 && (
          <Card className="border-amber-200 bg-amber-50">
            <CardHeader><CardTitle className="text-amber-900 flex items-center gap-2"><AlertTriangle className="h-5 w-5" /> Security Flags</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {flags.map((flag: string) => (
                <div key={flag} className="flex gap-3 text-sm">
                  <Info className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-bold text-amber-900">{flag.replace(/_/g, ' ')}</p>
                    <p className="text-amber-800">{FLAG_DESCRIPTIONS[flag] || "Anomaly detected."}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        <p className="text-center text-xs text-slate-400 pt-8">
          Verified by ChainVerify Anti-Counterfeit System
        </p>
      </div>
    </div>
  );
}

// 2. The default export just wraps the logic in Suspense
export default function VerifyPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    }>
      <VerifyContent />
    </Suspense>
  );
}