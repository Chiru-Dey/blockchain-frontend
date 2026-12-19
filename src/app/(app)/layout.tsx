"use client";

import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SidebarNav } from "@/components/sidebar-nav";
import { LoadingState } from "@/components/loading-state";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) router.push("/login");
  }, [user, isLoading, router]);

  useEffect(() => {
    const timeout = setTimeout(() => setMobileNavOpen(false), 0);
    return () => clearTimeout(timeout);
  }, [pathname]);

  if (isLoading) {
    return (
      <LoadingState
        label="Loading your session..."
        className="min-h-screen w-full"
        iconClassName="h-7 w-7"
      />
    );
  }

  return (
    <div className="flex min-h-screen overflow-x-hidden bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 border-r bg-white flex-col">
        <div className="p-6 border-b">
          <h1 className="text-xl font-bold text-slate-900">ChainVerify</h1>
          <p className="text-xs text-slate-500 mt-1">Operator Console</p>
        </div>
        <Suspense fallback={<div className="flex-1 p-4 space-y-2 animate-pulse"><div className="h-9 bg-slate-100 rounded-md" /><div className="h-9 bg-slate-100 rounded-md" /><div className="h-9 bg-slate-100 rounded-md" /></div>}>
          <SidebarNav />
        </Suspense>
        <div className="p-4 border-t mt-auto">
          <div className="flex items-center gap-3 mb-4 px-3">
            <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold">
              {user ? user.username[0].toUpperCase() : "…"}
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="text-sm font-medium truncate">{user?.username ?? "Loading"}</p>
              <p className="text-xs text-slate-500 capitalize">{user?.role ?? ""}</p>
            </div>
          </div>
          <Button variant="outline" className="w-full justify-start gap-2" onClick={logout}>
            <LogOut className="h-4 w-4" /> Logout
          </Button>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-white border-b flex items-center justify-between px-4 z-50">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            aria-label={mobileNavOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={mobileNavOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMobileNavOpen((open) => !open)}
          >
            {mobileNavOpen ? <X /> : <Menu />}
          </Button>
          <span className="font-bold text-lg">ChainVerify</span>
        </div>
        <Button variant="ghost" size="sm" onClick={logout}>Logout</Button>
      </div>

      {mobileNavOpen && (
        <div
          id="mobile-navigation"
          className="md:hidden fixed inset-0 top-16 z-40 bg-white overflow-y-auto"
        >
          <Suspense fallback={<LoadingState label="Loading navigation..." className="p-6" />}>
            <SidebarNav onNavigate={() => setMobileNavOpen(false)} />
          </Suspense>
          <div className="p-4 border-t">
            <p className="text-sm font-medium">{user?.username}</p>
            <p className="text-xs text-slate-500 capitalize">{user?.role}</p>
          </div>
        </div>
      )}

      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8 overflow-x-hidden pt-20 md:pt-8">
        {children}
      </main>
    </div>
  );
}