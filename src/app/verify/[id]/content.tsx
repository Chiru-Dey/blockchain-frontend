"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useParams } from "next/navigation";
import { VerdictBadge } from "@/components/verdict-badge";
import { HashCompare } from "@/components/hash-compare";
import { CustodyEvent } from "@/lib/types";
import {
  AlertTriangle,
  AlertCircle,
  Loader2,
  Info,
  Clock,
  CheckCircle2,
  MapPin,
  FileText,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LoadingState } from "@/components/loading-state";

const FLAG_DESCRIPTIONS: Record<string, string> = {
  HASH_MISMATCH:
    "The database record does not match the immutable blockchain anchor. The data may have been altered.",
  PREMATURE_SCAN:
    "This product was scanned before reaching the final retail stage.",
  CLONED_QR:
    "This QR code has been scanned excessively from multiple locations, suggesting it was copied.",
  IMPOSSIBLE_GEO_JUMP:
    "Scans occurred in distant locations within an impossible timeframe.",
  NO_CUSTODY_HISTORY:
    "No custody transfer events have been recorded for this product.",
};

export function VerifyContent() {
  const { id } = useParams();

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["verify", id],
    queryFn: () => api.verify(id as string),
    refetchInterval: false,
    refetchOnWindowFocus: false,
    staleTime: 1000 * 60 * 60,
  });
  if (isLoading)
    return (
      <LoadingState
        label="Verifying product..."
        className="min-h-screen bg-slate-50"
        iconClassName="h-7 w-7"
      />
    );

  if (error || !data)
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Card className="max-w-md w-full mx-4">
          <CardContent className="p-6 text-center">
            <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-bold mb-2">Verification Failed</h2>
            <p className="text-slate-600">
              Could not retrieve product data. Please check the URL and try
              again.
            </p>
            <Button
              type="button"
              className="mt-4"
              disabled={isFetching}
              onClick={() => refetch()}
            >
              {isFetching ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Retrying...
                </>
              ) : (
                "Try again"
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    );

  const {
    status,
    product,
    flags,
    chain_verified,
    scan_count_last_hour,
    history,
  } = data;

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:py-12 sm:px-6">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="text-center space-y-4">
          <VerdictBadge status={status} />
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 break-words">
            {product.name}
          </h1>
          <p className="text-lg text-slate-600">{product.brand}</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Product Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {Object.entries(product.attributes || {}).map(([key, value]) => (
              <div key={key} className="flex flex-col gap-1 sm:flex-row sm:justify-between text-sm">
                <span className="text-slate-500 capitalize">{key}:</span>
                <span className="font-medium">{value as string}</span>
              </div>
            ))}
            <div className="flex items-center justify-between text-sm pt-2 border-t">
              <span className="text-slate-500">Scans last hour:</span>
              <span className="font-medium flex items-center gap-1">
                <Clock className="h-3 w-3" /> {scan_count_last_hour}
              </span>
            </div>
          </CardContent>
        </Card>

        {chain_verified && (
          <Card>
            <CardHeader>
              <CardTitle>Blockchain Verification</CardTitle>
            </CardHeader>
            <CardContent>
              <HashCompare
                stored={product.data_hash}
                onChain={product.on_chain_hash || "Loading..."}
                matches={status !== "TAMPERED"}
              />
            </CardContent>
          </Card>
        )}

        {/* Custody History */}
        {history && history.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Product Journey</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="relative border-l-2 border-slate-200 ml-3 space-y-6 pl-6 py-2">
                {history.map((event: CustodyEvent) => (
                  <div key={event.id} className="relative">
                    <div className="absolute -left-[31px] top-1">
                      {event.tx_status === "confirmed" ? (
                        <CheckCircle2 className="h-5 w-5 text-green-600 bg-white rounded-full" />
                      ) : event.tx_status === "failed" ? (
                        <AlertCircle className="h-5 w-5 text-red-600 bg-white rounded-full" />
                      ) : (
                        <Clock className="h-5 w-5 text-yellow-600 bg-white rounded-full animate-pulse" />
                      )}
                    </div>

                    <div className="bg-white p-3 rounded-lg border shadow-sm">
                      <div className="flex flex-col gap-2 sm:flex-row sm:justify-between sm:items-start mb-1">
                        <div className="min-w-0">
                          <span className="font-bold text-sm">
                            {event.action}
                          </span>
                          <span className="text-xs text-muted-foreground ml-2">
                            by {event.actor_role}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500 break-words">
                          {new Date(event.created_at).toLocaleString()}
                        </span>
                      </div>
                      {event.location && (
                        <p className="text-xs text-slate-600 flex items-center gap-1 mt-1">
                          <MapPin className="h-3 w-3" /> {event.location}
                        </p>
                      )}
                      {event.notes && (
                        <p className="text-xs text-slate-500 italic mt-1 flex items-center gap-1">
                          <FileText className="h-3 w-3" /> &quot;{event.notes}
                          &quot;
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {flags && flags.length > 0 && (
          <Card className="border-amber-200 bg-amber-50">
            <CardHeader>
              <CardTitle className="text-amber-900 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" /> Security Flags
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {flags.map((flag: string) => (
                <div key={flag} className="flex gap-3 text-sm">
                  <Info className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-bold text-amber-900">
                      {flag.replace(/_/g, " ")}
                    </p>
                    <p className="text-amber-800">
                      {FLAG_DESCRIPTIONS[flag] || "Anomaly detected."}
                    </p>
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
