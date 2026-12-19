"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Clock,
  PackageCheck,
  Lock,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { TransferDialog } from "@/components/transfer-dialog";
import { CustodyTimeline } from "@/components/custody-timeline";
import { useAuth } from "@/lib/auth-context";
import { CustodyEvent } from "@/lib/types";
import Image from "next/image";
import { toast } from "sonner";

// Polling interval: 5s instead of 3s to reduce load
const POLL_INTERVAL_MS = 5000;

function hasPending(events: CustodyEvent[] | undefined): boolean {
  return events?.some((e) => e.tx_status === "pending") ?? false;
}

export function ProductDetailContent() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [historyPage, setHistoryPage] = useState(1);

  const { data: product, isLoading: productLoading } = useQuery({
    queryKey: ["product", id],
    queryFn: () => api.getProduct(id as string),
    refetchInterval: (query) =>
      query.state.data?.tx_status === "pending" ? POLL_INTERVAL_MS : false,
  });

  const { data: historyResponse, isLoading: historyLoading } = useQuery({
    queryKey: ["history", id, historyPage],
    queryFn: () => api.history(id as string, historyPage, 50),
    refetchInterval: (query) =>
      hasPending(query.state.data?.items) ? POLL_INTERVAL_MS : false,
    placeholderData: (previousData) => previousData, // Keep showing old data during refetch
  });

  const history = historyResponse?.items ?? [];
  const hasMoreHistory = historyResponse?.has_more ?? false;

  // Only fetch the QR once the product is actually anchored
  useEffect(() => {
    if (product?.id && product.tx_status === "confirmed") {
      api
        .getQrBlob(product.id)
        .then(setQrUrl)
        .catch(() => {});
    }
  }, [product?.id, product?.tx_status]);

  const handleReceive = async () => {
    if (!product) return;
    try {
      await api.transfer({
        product_id: product.id,
        action: "RECEIVED",
        to_party_id: user!.id,
      });
      toast.success("Product marked as received!");
      queryClient.invalidateQueries({ queryKey: ["history", id] });
      queryClient.invalidateQueries({ queryKey: ["product", id] });
    } catch {
      toast.error("Failed to mark as received");
    }
  };

  if (productLoading || historyLoading)
    return (
      <div className="flex justify-center p-10">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  if (!product)
    return (
      <div className="text-center p-10 text-red-500">Product not found</div>
    );

  const lastEvent = history && history.length > 0 ? history[history.length - 1] : null;

  // Gate 1: product hash must be on-chain before QR / transfer exist
  const isProductAnchored = product.tx_status === "confirmed";
  // Gate 2: the most recent custody action (e.g. the SHIPPED tx) must be confirmed
  const isLastActionConfirmed = !lastEvent || lastEvent.tx_status === "confirmed";

  const isShippedToMe = lastEvent?.action === "SHIPPED" && product.owner_id === user?.id;


  const canTransfer = 
    product.owner_id === user?.id && 
    isProductAnchored && 
    isLastActionConfirmed && 
    (!lastEvent || lastEvent.action === "RECEIVED") &&
    user.role !== "customer";
    
  const statusConfig = {
    pending: {
      color: "bg-yellow-100 text-yellow-800 border-yellow-200",
      icon: Clock,
      text: "Anchoring to Blockchain...",
    },
    confirmed: {
      color: "bg-green-100 text-green-800 border-green-200",
      icon: CheckCircle2,
      text: "Confirmed on Sepolia",
    },
    failed: {
      color: "bg-red-100 text-red-800 border-red-200",
      icon: AlertCircle,
      text: "Transaction Failed",
    },
  };
  const currentStatus = statusConfig[product.tx_status] || statusConfig.pending;
  const StatusIcon = currentStatus.icon;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{product.name}</h2>
          <p className="text-muted-foreground">{product.brand}</p>
        </div>
        <div
          className={`flex items-center gap-2 px-3 py-1 rounded-full border text-sm font-medium ${currentStatus.color}`}>
          <StatusIcon className="h-4 w-4" />
          {currentStatus.text}
        </div>
      </div>

      {/* Receive banner — button disabled until the SHIPPED tx confirms */}
      {isShippedToMe && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-blue-900">Action Required</h3>
            <p className="text-sm text-blue-700">
              {lastEvent?.tx_status === "pending"
                ? "Shipping transaction is pending on the blockchain. Please wait…"
                : "This product has been shipped to you. Please confirm receipt."}
            </p>
          </div>
          <Button
            onClick={handleReceive}
            disabled={lastEvent?.tx_status !== "confirmed"}
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed">
            <PackageCheck className="mr-2 h-4 w-4" /> Mark as Received
          </Button>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <Label>Batch Number</Label>
              <p className="font-mono text-sm bg-slate-100 p-2 rounded">
                {product.attributes?.batch || "N/A"}
              </p>
            </div>
            <div className="space-y-1">
              <Label>Product ID</Label>
              <p className="font-mono text-xs text-slate-500 break-all">
                {product.id}
              </p>
            </div>
            {product.tx_hash && (
              <div className="space-y-1">
                <Label>Transaction Hash</Label>
                <p className="font-mono text-xs text-slate-500 break-all">
                  {product.tx_hash}
                </p>
                {product.tx_status === "confirmed" && (
                  <a
                    href={`https://sepolia.etherscan.io/tx/${product.tx_hash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-blue-600 hover:underline flex items-center gap-1 mt-1">
                    View on Etherscan <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* QR — locked until anchored */}
        <Card>
          <CardHeader>
            <CardTitle>QR Code</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center p-6">
            {isProductAnchored ? (
              qrUrl ? (
                <Image
                  src={qrUrl}
                  alt="Product QR"
                  width={192}
                  height={192}
                  unoptimized
                  className="border rounded-lg"
                />
              ) : (
                <div className="w-48 h-48 bg-slate-100 rounded-lg flex items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              )
            ) : (
              <div className="w-48 h-48 bg-slate-50 border-2 border-dashed border-slate-200 rounded-lg flex flex-col items-center justify-center text-slate-400">
                <Lock className="h-8 w-8 mb-2" />
                <p className="text-xs font-medium">Locked until confirmed</p>
              </div>
            )}
            <p className="text-xs text-muted-foreground mt-4 text-center">
              {isProductAnchored
                ? "Scan to verify authenticity"
                : "Available after blockchain confirmation"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Transfer — hidden until anchored AND last action confirmed */}
      {canTransfer && (
        <Card>
          <CardHeader>
            <CardTitle>Transfer Ownership</CardTitle>
          </CardHeader>
          <CardContent>
            <TransferDialog
              productId={product.id}
              onTransferComplete={() => {
                queryClient.invalidateQueries({ queryKey: ["history", id] });
                queryClient.invalidateQueries({ queryKey: ["product", id] });
              }}
            />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>History</CardTitle>
        </CardHeader>
        <CardContent>
          <CustodyTimeline
            events={history}
            isFetching={historyResponse !== undefined && historyResponse !== null}
          />
          {(hasMoreHistory || historyPage > 1) && (
            <div className="flex items-center justify-between mt-4 pt-4 border-t">
              <span className="text-sm text-slate-500">
                Page {historyPage}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                  disabled={historyPage <= 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setHistoryPage((p) => p + 1)}
                  disabled={!hasMoreHistory}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}