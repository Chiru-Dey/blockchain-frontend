"use client";

import { Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Loader2, Plus } from "lucide-react";

function ProductsContent() {
  const { user } = useAuth();
  const { data: products, isLoading } = useQuery({
    queryKey: ["products"],
    queryFn: api.listProducts,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Products</h2>
          <p className="text-muted-foreground">Manage your supply chain inventory.</p>
        </div>
        {user?.role === "manufacturer" && (
          <Link href="/products/new">
            <Button>
              <Plus className="mr-2 h-4 w-4" /> New Product
            </Button>
          </Link>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {products?.map((product) => (
          <Link key={product.id} href={`/products/${product.id}`}>
            <Card className="hover:shadow-md transition-shadow cursor-pointer">
              <CardHeader className="pb-2">
                <div className="flex justify-between items-start">
                  <CardTitle className="text-lg">{product.name}</CardTitle>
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
        {products?.length === 0 && (
          <div className="col-span-full text-center py-12 text-muted-foreground">
            {user?.role === "manufacturer"
              ? "No products found. Create your first product to get started."
              : "No products in your custody yet. They will appear here once shipped to you."}
          </div>
        )}
      </div>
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

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="flex justify-center p-10"><Loader2 className="h-8 w-8 animate-spin" /></div>}>
      <ProductsContent />
    </Suspense>
  );
}