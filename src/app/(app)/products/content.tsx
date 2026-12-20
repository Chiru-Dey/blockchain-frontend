"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import {
  AlertCircle,
  Loader2,
  Plus,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { LoadingState } from "@/components/loading-state";

const PAGE_SIZE = 20;

export function ProductsContent() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);

  const {
    data: response,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["products", page],
    queryFn: () => api.listProducts(page, PAGE_SIZE),
    placeholderData: (previousData) => previousData,
    // Refetch once every time you land on this page (navigate back from a
    // product detail page). No continuous polling — just one fresh request
    // per visit so statuses and newly shipped products are current.
    staleTime: 0,
  });

  const products = response?.items ?? [];
  const hasMore = response?.has_more ?? false;

  if (isLoading && !products.length) {
    return <LoadingState label="Loading products..." className="min-h-[50vh]" />;
  }

  if (isError) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 text-center space-y-3">
            <AlertCircle className="h-8 w-8 text-destructive mx-auto" />
            <h2 className="font-semibold">Could not load products</h2>
            <p className="text-sm text-muted-foreground">
              {error instanceof Error ? error.message : "Please try again."}
            </p>
            <Button type="button" disabled={isFetching} onClick={() => refetch()}>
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
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">Products</h2>
          <p className="text-muted-foreground">Manage your supply chain inventory.</p>
        </div>
        {user?.role === "manufacturer" && (
          <Link href="/products/new" className="w-full sm:w-auto">
            <Button className="w-full sm:w-auto">
              <Plus className="mr-2 h-4 w-4" /> New Product
            </Button>
          </Link>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {products.map((product) => (
          <Link key={product.id} href={`/products/${product.id}`}>
            <Card className="h-full hover:shadow-md transition-shadow cursor-pointer">
              <CardHeader className="pb-2">
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-between sm:items-start">
                  <CardTitle className="text-lg break-words">{product.name}</CardTitle>
                  <StatusBadge status={product.tx_status} />
                </div>
                <p className="text-sm text-muted-foreground">{product.brand}</p>
              </CardHeader>
              <CardContent>
                <div className="text-xs font-mono text-slate-400 truncate">
                  ID: {product.id}
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
        {products.length === 0 && (
          <div className="col-span-full text-center py-12 text-muted-foreground">
            {user?.role === "manufacturer"
              ? "No products found. Create your first product to get started."
              : "No products in your custody yet. They will appear here once shipped to you."}
          </div>
        )}
      </div>
      {isFetching && products.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-center gap-2 text-sm text-muted-foreground"
        >
          <Loader2 className="h-4 w-4 animate-spin" />
          Updating products...
        </div>
      )}
      {(hasMore || page > 1) && (
        <div className="flex items-center justify-center gap-4 pt-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1 || isFetching}
          >
            <ChevronLeft className="h-4 w-4" /> Previous
          </Button>
          <span className="text-sm text-slate-500">Page {page}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => p + 1)}
            disabled={!hasMore || isFetching}
          >
            Next <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, "default" | "secondary" | "destructive"> = {
    confirmed: "default",
    pending: "secondary",
    failed: "destructive",
  };
  return (
    <Badge variant={variants[status] || "secondary"} className="capitalize">
      {status}
    </Badge>
  );
}
