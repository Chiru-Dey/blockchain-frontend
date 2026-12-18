"use client";

import { Suspense, useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SidebarNav } from "@/components/sidebar-nav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/login");
    }
  }, [user, isLoading, router]);

  if (isLoading || !user) return null;

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar (Hidden on mobile) */}
      <aside className="hidden md:flex w-64 border-r bg-white flex-col shrink-0">
        <div className="p-6 border-b">
          <h1 className="text-xl font-bold text-slate-900">ChainVerify</h1>
          <p className="text-xs text-slate-500 mt-1">Operator Console</p>
        </div>

        <Suspense
          fallback={
            <div className="flex-1 p-4 space-y-2 animate-pulse">
              <div className="h-9 bg-slate-100 rounded-md" />
              <div className="h-9 bg-slate-100 rounded-md" />
              <div className="h-9 bg-slate-100 rounded-md" />
            </div>
          }
        >
          <SidebarNav />
        </Suspense>

        <div className="p-4 border-t mt-auto">
          <div className="flex items-center gap-3 mb-4 px-3">
            <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold">
              {user.username[0].toUpperCase()}
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="text-sm font-medium truncate">{user.username}</p>
              <p className="text-xs text-slate-500 capitalize">{user.role}</p>
            </div>
          </div>
          <Button variant="outline" className="w-full justify-start gap-2" onClick={logout}>
            <LogOut className="h-4 w-4" /> Logout
          </Button>
        </div>
      </aside>

      {/* Mobile Top Bar (Hidden on desktop) */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-white border-b flex items-center justify-between px-4 z-50">
        <span className="font-bold text-lg text-slate-900">ChainVerify</span>
        <Button variant="ghost" size="sm" onClick={logout}>
          <LogOut className="h-4 w-4" />
        </Button>
      </div>

      {/* Main Content */}
      {/* pt-20 pushes content down on mobile so it isn't hidden by the top bar. md:pt-8 resets it for desktop. */}
      <main className="flex-1 p-4 md:p-8 pt-20 md:pt-8 overflow-auto">
        {children}
      </main>
    </div>
  );
}