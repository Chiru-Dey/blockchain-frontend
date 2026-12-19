"use client";

import { Suspense, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, Copy, Check } from "lucide-react";
import { toast } from "sonner";

function ProfileContent() {
  const { user } = useAuth();
  const [copied, setCopied] = useState(false);

  if (!user) {
    return <div className="flex justify-center p-10"><Loader2 className="h-8 w-8 animate-spin" /></div>;
  }

  const copyId = async () => {
    await navigator.clipboard.writeText(user.id);
    setCopied(true);
    toast.success("Party ID copied");
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Profile</h2>
        <p className="text-muted-foreground">Your identity on the supply chain.</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Account</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">Username</span>
            <span className="font-medium">{user.username}</span>
          </div>
          <div className="flex justify-between text-sm items-center">
            <span className="text-slate-500">Role</span>
            <Badge variant="secondary" className="capitalize">{user.role}</Badge>
          </div>
          <div className="space-y-1">
            <span className="text-sm text-slate-500">Party ID</span>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-xs font-mono bg-slate-100 p-2 rounded break-all">{user.id}</code>
              <Button variant="outline" size="sm" onClick={copyId}>
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
            <p className="text-xs text-slate-400">
              Your on-chain party identifier. Transfers in the UI use username lookup;
              this ID is what the API records as actor / owner.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="flex justify-center p-10"><Loader2 className="h-8 w-8 animate-spin" /></div>}>
      <ProfileContent />
    </Suspense>
  );
}