"use client";

import { Suspense } from "react";
import { useAuth } from "@/lib/auth-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { LoadingState } from "@/components/loading-state";

function DashboardContent() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  if (isLoading || !user) {
    return <LoadingState label="Loading dashboard..." className="min-h-[50vh]" />;
  }
  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight break-words">
          Welcome back, {user.username}
        </h2>
        <p className="text-muted-foreground">Here&apos;s an overview of your supply chain operations.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Your Role</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold capitalize">{user.role}</div>
          </CardContent>
        </Card>
        {user.role === "manufacturer" && (
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent>
              <Button
                className="w-full sm:w-auto"
                onClick={() => router.push("/products/new")}
              >
                <Plus className="mr-2 h-4 w-4" /> Create New Product
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading dashboard..." className="min-h-[50vh]" />}>
      <DashboardContent />
    </Suspense>
  );
}