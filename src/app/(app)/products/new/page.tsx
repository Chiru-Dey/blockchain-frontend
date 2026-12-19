"use client";

import { useAuth } from "@/lib/auth-context";
import { useEffect } from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export default function NewProductPage() {
  const router = useRouter();
  const { user } = useAuth();

  useEffect(() => {
    if (user && user.role !== "manufacturer") {
      toast.error("Only manufacturers can create products");
      router.push("/products");
    }
  }, [user, router]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", brand: "", batch: "" });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const product = await api.createProduct({
        name: form.name,
        brand: form.brand,
        attributes: { batch: form.batch },
      });
      toast.success("Product created! Anchoring to blockchain...");
      router.push(`/products/${product.id}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to create product",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Create Product</h2>
        <p className="text-muted-foreground">
          Register a new product and anchor its hash to the blockchain.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Product Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Product Name</Label>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Paracetamol 500mg"
              />
            </div>
            <div className="space-y-2">
              <Label>Brand</Label>
              <Input
                required
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                placeholder="e.g. Acme Pharma"
              />
            </div>
            <div className="space-y-2">
              <Label>Batch Number</Label>
              <Input
                required
                value={form.batch}
                onChange={(e) => setForm({ ...form, batch: e.target.value })}
                placeholder="e.g. B-2026-11"
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Anchoring...
                </>
              ) : (
                "Create & Anchor"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
