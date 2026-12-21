"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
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
  ChevronRight
} from "lucide-react";
import { TransferDialog } from "@/components/transfer-dialog";
import { CustodyTimeline } from "@/components/custody-timeline";
import { useAuth } from "@/lib/auth-context";
import Image from "next/image";
import { toast } from "sonner";
import { LoadingState } from "@/components/loading-state";

const POLL_INTERVAL_MS = 5000;

export function ProductDetailContent() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [qrStatus, setQrStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [qrAttempt, setQrAttempt] = useState(0);
  const [receiving, setReceiving] = useState(false);
  const [retryingProduct, setRetryingProduct] = useState(false);
  const [retryingEvents, setRetryingEvents] = useState<Set<string>>(
    new Set(),
  );

  // useParams() can return string | string[] | undefined. Normalize to a
  // single string and fall back to "not found" if missing or malformed.
  const productId = typeof id === "string" ? id : undefined;

  const {
    data: product,
    isLoading: productLoading,
    isFetching: productFetching,
    isError: productError,
    error: productErrorDetail,
    refetch: refetchProduct,
  } = useQuery({
    queryKey: ["product", productId],
    queryFn: () => api.getProduct(productId!),
    enabled: !!productId,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) return false;
      // Distractionless background polling: only while the product itself is
      // anchoring, OR while the latest custody transaction (shipping/receiving)
      // is still pending on-chain. Stops automatically once both are confirmed.
      return data.tx_status === "pending" || data.last_tx_status === "pending"
        ? POLL_INTERVAL_MS
        : false;
    },
  });

  const {
    data: historyResponse,
    isLoading: historyLoading,
    isFetching: historyFetching,
    isError: historyError,
    error: historyErrorDetail,
    refetch: refetchHistory,
  } = useQuery({
    queryKey: ["history", productId, historyPage],
    queryFn: () => api.history(productId!, historyPage, 50),
    enabled: !!productId,
    placeholderData: (previousData) => previousData,
    // Distractionless background polling: only while any custody event is
    // still pending on-chain. Stops automatically once all confirmed — so
    // the custody timeline UI updates without a manual refresh.
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data?.items?.length) return false;
      const hasPending = data.items.some((e) => e.tx_status === "pending");
      return hasPending ? POLL_INTERVAL_MS : false;
    },
  });

  const history = historyResponse?.items ?? [];
  const hasMoreHistory = historyResponse?.has_more ?? false;

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    queueMicrotask(() => {
      if (!active) return;
      setQrUrl(null);
      setQrStatus(
        product?.id && product.tx_status === "confirmed"
          ? "loading"
          : "idle",
      );
    });

    if (!product?.id || product.tx_status !== "confirmed") {
      return () => {
        active = false;
      };
    }

    api
      .getQrBlob(product.id)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setQrUrl(url);
        setQrStatus("ready");
      })
      .catch(() => {
        if (active) setQrStatus("error");
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [product?.id, product?.tx_status, qrAttempt]);

  // Handle missing/malformed product ID before any data-dependent rendering.
  if (!productId) {
    return <div className="text-center p-10 text-red-500">Product not found</div>;
  }

  const handleReceive = async () => {
    if (!product || !user || receiving) return;
    setReceiving(true);
    try {
      await api.transfer({
        product_id: product.id,
        action: "RECEIVED",
        to_party_id: user.id,
      });
      toast.success("Product marked as received!");
      queryClient.invalidateQueries({ queryKey: ["history", id] });
      queryClient.invalidateQueries({ queryKey: ["product", id] });
    } catch {
      toast.error("Failed to mark as received");
    } finally {
      setReceiving(false);
    }
  };

  const handleRetryProduct = async () => {
    if (!product || retryingProduct) return;
    setRetryingProduct(true);
    try {
      await api.retryProduct(product.id);
      toast.success("Product re-anchoring to blockchain...");
      queryClient.invalidateQueries({ queryKey: ["product", id] });
    } catch {
      toast.error("Failed to retry product anchoring");
    } finally {
      setRetryingProduct(false);
    }
  };

  const handleRetryEvent = async (eventId: string) => {
    if (retryingEvents.has(eventId)) return;
    setRetryingEvents((prev) => new Set([...prev, eventId]));
    try {
      await api.retryCustodyEvent(eventId);
      toast.success("Custody event re-anchoring to blockchain...");
      queryClient.invalidateQueries({ queryKey: ["history", id] });
      queryClient.invalidateQueries({ queryKey: ["product", id] });
    } catch {
      toast.error("Failed to retry custody event");
    } finally {
      setRetryingEvents((prev) => {
        const next = new Set(prev);
        next.delete(eventId);
        return next;
      });
    }
  };

  if (productLoading || historyLoading) {
    return <LoadingState label="Loading product..." className="min-h-[50vh]" />;
  }

  if (productError || historyError) {
    const error = productError ? productErrorDetail : historyErrorDetail;
    // A 404 on getProduct means the product does not exist — show dedicated UI.
    const isNotFound =
      productError &&
      productErrorDetail instanceof ApiError &&
      productErrorDetail.status === 404;
    if (isNotFound) {
      return (
        <div className="text-center p-10 text-red-500">Product not found</div>
      );
    }
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 text-center space-y-3">
            <AlertCircle className="h-8 w-8 text-destructive mx-auto" />
            <h2 className="font-semibold">Could not load product data</h2>
            <p className="text-sm text-muted-foreground">
              {error instanceof Error ? error.message : "Please try again."}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              {productError && (
                <Button
                  type="button"
                  disabled={productFetching}
                  onClick={() => refetchProduct()}
                >
                  {productFetching ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Retrying product...
                    </>
                  ) : (
                    "Retry product"
                  )}
                </Button>
              )}
              {historyError && (
                <Button
                  type="button"
                  disabled={historyFetching}
                  onClick={() => refetchHistory()}
                >
                  {historyFetching ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Retrying history...
                    </>
                  ) : (
                    "Retry history"
                  )}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!product)
    return (
      <div className="text-center p-10 text-red-500">Product not found</div>
    );

  // Step 2d: History is the source of truth for the latest custody action.
  // product.last_action / last_tx_status are denormalized caches that may be stale
  // (e.g., still showing "SHIPPED" after a RECEIVED was confirmed). Prefer the
  // latest history event, falling back to product fields only when history is empty.
  const latestEvent = history.length > 0 ? history[history.length - 1] : null;
  const lastAction = latestEvent?.action ?? product.last_action ?? null;
  const lastTx = latestEvent?.tx_status ?? product.last_tx_status ?? null;

  const isProductAnchored = product.tx_status === "confirmed";
  const isLastActionConfirmed = !lastAction || lastTx === "confirmed";
  const isShippedToMe = lastAction === "SHIPPED" && product.owner_id === user?.id;

  const canTransfer = 
    product.owner_id === user?.id && 
    isProductAnchored && 
    isLastActionConfirmed && 
    (!lastAction || lastAction === "RECEIVED") &&
    user.role !== "customer";

  const statusConfig = {
    pending: { color: "bg-yellow-100 text-yellow-800 border-yellow-200", icon: Clock, text: "Anchoring to Blockchain..." },
    confirmed: { color: "bg-green-100 text-green-800 border-green-200", icon: CheckCircle2, text: "Confirmed on Sepolia" },
    failed: { color: "bg-red-100 text-red-800 border-red-200", icon: AlertCircle, text: "Transaction Failed" },
  };
  const currentStatus = statusConfig[product.tx_status] || statusConfig.pending;
  const StatusIcon = currentStatus.icon;

  // Safe attribute renderer
  const renderAttr = (v: unknown) =>
    typeof v === "object" && v !== null ? JSON.stringify(v) : String(v);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight break-words">
            {product.name}
          </h2>
          <p className="text-muted-foreground">{product.brand}</p>
        </div>
        <div
          className={`w-fit flex items-center gap-2 px-3 py-1 rounded-full border text-sm font-medium ${currentStatus.color}`}>
          <StatusIcon className="h-4 w-4" />
          {currentStatus.text}
          {product.tx_status === "failed" && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleRetryProduct}
              disabled={retryingProduct}
            >
              {retryingProduct ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Retrying...
                </>
              ) : (
                "Retry"
              )}
            </Button>
          )}
        </div>
      </div>

      {isShippedToMe && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-bold text-blue-900">Action Required</h3>
            <p className="text-sm text-blue-700">
              {lastTx === "pending"
                ? "Shipping transaction is pending on blockchain. Please wait..."
                : "This product has been shipped to you. Please confirm receipt."}
            </p>
          </div>
          <Button
            onClick={handleReceive}
            disabled={
              lastTx !== "confirmed" || receiving
            }
            className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed">
            {receiving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Confirming...
              </>
            ) : (
              <>
                <PackageCheck className="mr-2 h-4 w-4" />
                Mark as Received
              </>
            )}
          </Button>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Details</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <Label>Batch Number</Label>
              <p className="font-mono text-sm bg-slate-100 p-2 rounded">
                {product.attributes?.batch ? renderAttr(product.attributes.batch) : "N/A"}
              </p>
            </div>
            <div className="space-y-1">
              <Label>Product ID</Label>
              <p className="font-mono text-xs text-slate-500 break-all">{product.id}</p>
            </div>
            {product.tx_hash && (
              <div className="space-y-1">
                <Label>Transaction Hash</Label>
                <p className="font-mono text-xs text-slate-500 break-all">{product.tx_hash}</p>
                {product.tx_status === "confirmed" && (
                  <a href={`https://sepolia.etherscan.io/tx/${product.tx_hash}`} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline flex items-center gap-1 mt-1">
                    View on Etherscan <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>QR Code</CardTitle></CardHeader>
          <CardContent className="flex flex-col items-center justify-center p-6">
            {isProductAnchored ? (
              qrStatus === "ready" && qrUrl ? (
                <Image
                  src={qrUrl}
                  alt="Product QR"
                  width={192}
                  height={192}
                  unoptimized
                  className="border rounded-lg"
                />
              ) : qrStatus === "loading" ? (
                <div className="w-48 h-48 bg-slate-100 rounded-lg flex items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : (
                <div className="w-48 h-48 bg-red-50 border border-red-200 rounded-lg flex flex-col items-center justify-center p-4 text-center">
                  <AlertCircle className="h-6 w-6 text-red-500 mb-2" />
                  <p className="text-xs text-red-700">QR could not be loaded.</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={() => setQrAttempt((attempt) => attempt + 1)}
                  >
                    Try again
                  </Button>
                </div>
              )
            ) : (
              <div className="w-48 h-48 bg-slate-50 border-2 border-dashed border-slate-200 rounded-lg flex flex-col items-center justify-center text-slate-400">
                <Lock className="h-8 w-8 mb-2" />
                <p className="text-xs font-medium">Locked until confirmed</p>
              </div>
            )}
            <p className="text-xs text-muted-foreground mt-4 text-center">
              {isProductAnchored ? "Scan to verify authenticity" : "Available after blockchain confirmation"}
            </p>
          </CardContent>
        </Card>
      </div>

      {canTransfer && (
        <Card>
          <CardHeader><CardTitle>Transfer Ownership</CardTitle></CardHeader>
          <CardContent>
            <TransferDialog productId={product.id} onTransferComplete={() => {
              queryClient.invalidateQueries({ queryKey: ["history", id] });
              queryClient.invalidateQueries({ queryKey: ["product", id] });
            }} />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>History</CardTitle></CardHeader>
        <CardContent>
          <CustodyTimeline
            events={history}
            isFetching={historyFetching}
            onRetry={handleRetryEvent}
            retrying={retryingEvents}
          />
          {(hasMoreHistory || historyPage > 1) && (
            <div className="flex items-center justify-between mt-4 pt-4 border-t">
              <span className="text-sm text-slate-500">Page {historyPage}</span>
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