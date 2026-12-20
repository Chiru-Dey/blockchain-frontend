"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLinkStatus } from "next/link";
import { cn } from "@/lib/utils";
import {
  Package,
  LayoutDashboard,
  User,
  Loader2,
} from "lucide-react";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/products", label: "Products", icon: Package },
  { href: "/profile", label: "Profile", icon: User },
];

interface SidebarNavProps {
  onNavigate?: () => void;
}

function NavIcon({ icon: Icon }: { icon: typeof LayoutDashboard }) {
  const { pending } = useLinkStatus();
  return pending ? (
    <Loader2 aria-label="Navigating" className="h-4 w-4 animate-spin" />
  ) : (
    <Icon className="h-4 w-4" />
  );
}

export function SidebarNav({ onNavigate }: SidebarNavProps) {
  const pathname = usePathname();
  return (
    <nav className="flex-1 p-4 space-y-1">
      {navItems.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          onClick={onNavigate}
          className={cn(
            "flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md transition-colors",
            pathname === item.href
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:bg-slate-100"
          )}
        >
          <NavIcon icon={item.icon} />
          {item.label}
        </Link>
      ))}
    </nav>
  );
}