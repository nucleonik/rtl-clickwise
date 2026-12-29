"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  BookOpen,
  Users,
  BarChart3,
  ShieldAlert,
  LogOut,
  GraduationCap,
  Loader2,
} from "lucide-react";

const ORG_NAME =
  process.env.NEXT_PUBLIC_ORG_NAME || "RTLShield";

interface PortalNavProps {
  user: {
    name: string;
    email: string;
    role: string;
    department: string | null;
  };
}

export function PortalNav({ user }: PortalNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isAdmin = user.role === "ADMIN";
  const [signingOut, setSigningOut] = useState(false);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const adminLinks = [
    { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
    { href: "/admin/trainings", label: "Trainings & MCQs", icon: BookOpen },
    { href: "/admin/phishing", label: "Phishing Sims", icon: ShieldAlert },
    { href: "/admin/employees", label: "Employees & Invites", icon: Users },
    { href: "/admin/reports", label: "Reports & Emails", icon: BarChart3 },
  ];

  const employeeLinks = [
    { href: "/dashboard", label: "My Dashboard", icon: GraduationCap, exact: true },
  ];

  const navItems = isAdmin ? adminLinks : employeeLinks;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur no-print">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 h-16">
        <div className="flex items-center gap-6">
          <Link
            href={isAdmin ? "/admin" : "/dashboard"}
            className="flex items-center gap-3 font-bold text-slate-900"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="ReliSource"
              className="h-8 w-auto object-contain"
            />
            <div className="h-6 w-px bg-slate-200 hidden sm:block" />
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-tight">{ORG_NAME}</div>
              <div className="text-[11px] font-medium text-slate-500">
                {isAdmin ? "Admin Console" : "Employee Portal"}
              </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-blue-50 text-blue-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {isAdmin && (
            <Link
              href={pathname.startsWith("/admin") ? "/dashboard" : "/admin"}
              className="hidden sm:inline-flex items-center rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {pathname.startsWith("/admin")
                ? "Employee View"
                : "Admin Console"}
            </Link>
          )}
          <div className="hidden sm:block text-right">
            <div className="text-xs font-semibold text-slate-900">
              {user.name}
            </div>
            <div className="text-[11px] text-slate-500">
              {user.department || user.role}
            </div>
          </div>
          <button
            type="button"
            disabled={signingOut}
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-red-50 hover:text-red-700 hover:border-red-200 disabled:opacity-60 transition cursor-pointer"
          >
            {signingOut ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LogOut className="h-3.5 w-3.5" />
            )}
            {signingOut ? "Signing Out..." : "Sign Out"}
          </button>
        </div>
      </div>

      {/* Mobile Nav */}
      <div className="flex md:hidden items-center gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                active
                  ? "bg-blue-50 text-blue-700"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
