"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Loader2, ExternalLink, CheckCircle2, AlertCircle, Clock } from "lucide-react";
import { useEffect, useState } from "react";
import Image from "next/image";
import { TransferDialog } from "@/components/transfer-dialog";
import { CustodyTimeline } from "@/components/custody-timeline";
import { useAuth } from "@/lib/auth-context";

export default function ProductDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [qrUrl, setQrUrl] = useState<string | null>(null);

  const { data: product, isLoading, refetch } = useQuery({
    queryKey: ["product", id],
    queryFn: () => api.getProduct(id as string),
    // The magic: poll every 3s ONLY while status is pending
    refetchInterval: (query) => (query.state.data?.tx_status === "pending" ? 3000 : false),
  });

  useEffect(() => {
    if (product?.id) {
      api.getQrBlob(product.id).then(setQrUrl).catch(() => {});
    }
  }, [product?.id]);

  if (isLoading) return <div className="flex justify-center p-10"><Loader2 className="h-8 w-8 animate-spin" /></div>;
  if (!product) return <div className="text-center p-10 text-red-500">Product not found</div>;

  const statusConfig = {
    pending: { color: "bg-yellow-100 text-yellow-800 border-yellow-200", icon: Clock, text: "Anchoring to Blockchain..." },
    confirmed: { color: "bg-green-100 text-green-800 border-green-200", icon: CheckCircle2, text: "Confirmed on Sepolia" },
    failed: { color: "bg-red-100 text-red-800 border-red-200", icon: AlertCircle, text: "Transaction Failed" },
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
        <div className={`flex items-center gap-2 px-3 py-1 rounded-full border text-sm font-medium ${currentStatus.color}`}>
          <StatusIcon className="h-4 w-4" />
          {currentStatus.text}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Details</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <Label>Batch Number</Label>
              <p className="font-mono text-sm bg-slate-100 p-2 rounded">{product.attributes?.batch || "N/A"}</p>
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
            {qrUrl ? (
              <Image src={qrUrl} alt="Product QR" width={192} height={192} unoptimized className="border rounded-lg" />
            ) : (
              <div className="w-48 h-48 bg-slate-100 rounded-lg flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>
            )}
            <p className="text-xs text-muted-foreground mt-4 text-center">Scan to verify authenticity</p>
          </CardContent>
        </Card>
      </div>

      {/* Transfer Section - Only show if current user is the owner */}
      {product.owner_id === user?.id && (
        <Card>
          <CardHeader><CardTitle>Transfer Ownership</CardTitle></CardHeader>
          <CardContent>
            <TransferDialog 
              productId={product.id} 
              onTransferComplete={() => refetch()} 
            />
          </CardContent>
        </Card>
      )}

      {/* History Section */}
      <Card>
        <CardHeader><CardTitle>Custody History</CardTitle></CardHeader>
        <CardContent>
          <CustodyTimeline productId={product.id} />
        </CardContent>
      </Card>
    </div>
  );
}