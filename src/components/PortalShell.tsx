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
  Menu,
  X,
  ArrowLeftRight,
} from "lucide-react";

const RAW_ORG = process.env.NEXT_PUBLIC_ORG_NAME || "RTL Shield";
const ORG_NAME = RAW_ORG.replace(/RTL\s*ClickWise/gi, "RTL Shield");

interface PortalShellProps {
  user: {
    name: string;
    email: string;
    role: string;
    department: string | null;
  };
  children: React.ReactNode;
}

export function PortalShell({ user, children }: PortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isAdmin = user.role === "ADMIN";
  const inAdminArea = pathname.startsWith("/admin");

  const [signingOut, setSigningOut] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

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
    {
      href: "/dashboard",
      label: "My Dashboard",
      icon: GraduationCap,
      exact: true,
    },
  ];

  const navItems = isAdmin && inAdminArea ? adminLinks : employeeLinks;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      {/* Sidebar Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
        <Link
          href={isAdmin ? "/admin" : "/dashboard"}
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 min-w-0"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="ReliSource"
            className="h-7 w-auto shrink-0 object-contain"
          />
          <div className="h-5 w-px bg-slate-200 shrink-0" />
          <div className="leading-tight truncate">
            <div className="text-sm font-bold tracking-tight text-slate-900 truncate">
              {ORG_NAME}
            </div>
            <div className="text-[11px] font-medium text-slate-500">
              {inAdminArea ? "Admin Console" : "Employee Portal"}
            </div>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto px-3 py-5">
        <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {inAdminArea ? "Security Console" : "Training Portal"}
        </div>
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition ${
                  active
                    ? "bg-blue-50 text-blue-700 font-semibold shadow-2xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-blue-600" : "text-slate-400"
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Subtle Sidebar Footer */}
      <div className="border-t border-slate-100 px-5 py-3.5 text-[11px] text-slate-400">
        {ORG_NAME} · Security Awareness
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Desktop Fixed Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Clean Minimal Top Bar (only mobile menu, Employee View switcher, user, Sign Out) */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 sm:px-6 backdrop-blur no-print">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link
              href={isAdmin ? "/admin" : "/dashboard"}
              className="flex lg:hidden items-center gap-2"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt="ReliSource"
                className="h-6 w-auto object-contain"
              />
              <span className="text-sm font-bold text-slate-900">
                {ORG_NAME}
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            {isAdmin && (
              <Link
                href={inAdminArea ? "/dashboard" : "/admin"}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-blue-600" />
                {inAdminArea ? "Employee View" : "Admin Console"}
              </Link>
            )}

            <div className="hidden sm:block text-right leading-tight border-l border-slate-200 pl-3">
              <div className="text-xs font-semibold text-slate-900 whitespace-nowrap">
                {user.name}
              </div>
              <div className="text-[11px] text-slate-500 whitespace-nowrap">
                {user.department || user.role}
              </div>
            </div>

            <button
              type="button"
              disabled={signingOut}
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 disabled:opacity-60 whitespace-nowrap transition cursor-pointer"
            >
              {signingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
              {signingOut ? "Signing Out..." : "Sign Out"}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
