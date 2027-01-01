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
  Settings,
  FileCheck2,
} from "lucide-react";

const RAW_ORG = process.env.NEXT_PUBLIC_ORG_NAME || "RTL Shield";
const ORG_NAME = RAW_ORG.replace(/RTL\s*(ClickWise|Shield)/gi, "RTL Shield");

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
    {
      href: "/admin",
      label: "Overview",
      shortLabel: "Overview",
      icon: LayoutDashboard,
      exact: true,
    },
    {
      href: "/admin/trainings",
      label: "Trainings & MCQs",
      shortLabel: "Trainings",
      icon: BookOpen,
    },
    {
      href: "/admin/phishing",
      label: "Phishing sims",
      shortLabel: "Phishing",
      icon: ShieldAlert,
    },
    {
      href: "/admin/policies",
      label: "Policies",
      shortLabel: "Policies",
      icon: FileCheck2,
    },
    {
      href: "/admin/employees",
      label: "Employees & invites",
      shortLabel: "People",
      icon: Users,
    },
    {
      href: "/admin/reports",
      label: "Reports & email log",
      shortLabel: "Reports",
      icon: BarChart3,
    },
    {
      href: "/admin/settings",
      label: "Settings",
      shortLabel: "Settings",
      icon: Settings,
    },
  ];

  const employeeLinks = [
    {
      href: "/dashboard",
      label: "My training",
      shortLabel: "Training",
      icon: GraduationCap,
      exact: true,
    },
  ];

  const navItems = isAdmin && inAdminArea ? adminLinks : employeeLinks;

  const activeNavItem = navItems.find((item) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href)
  );

  const initials = user.name
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-900/8">
      {/* Brand header — 64px height */}
      <div className="flex h-16 items-center justify-between border-b border-slate-900/8 px-4">
        <Link
          href={isAdmin ? "/admin" : "/dashboard"}
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 min-w-0"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="ReliSource"
            className="h-6 w-auto shrink-0 object-contain"
          />
          <div className="h-5 w-px bg-slate-900/10 shrink-0" />
          <div className="leading-tight truncate">
            <div className="text-[15px] font-semibold text-[#111827] truncate">
              {ORG_NAME}
            </div>
            <div className="text-xs text-[#6b7487]">
              {inAdminArea ? "Admin console" : "Employee portal"}
            </div>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#4b5565] hover:bg-[#eceff4] cursor-pointer"
          aria-label="Close menu"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>

      {/* Navigation rows: 36px height, 4px gap, 24px above / 8px below section label */}
      <div className="flex-1 overflow-y-auto px-4 pb-4">
        <div className="mt-6 mb-2 px-2 text-xs font-medium text-[#6b7487]">
          {inAdminArea ? "Security console" : "Workspace"}
        </div>
        <nav className="space-y-1" aria-label="Main navigation">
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
                className={`relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm whitespace-nowrap ${
                  active
                    ? "bg-[#eceff4] text-[#111827] font-medium"
                    : "text-[#4b5565] hover:bg-[#f5f7fa] hover:text-[#111827]"
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-[#0369a1]"
                  />
                )}
                <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                  <Icon
                    className={`h-4 w-4 ${
                      active ? "text-[#0369a1]" : "text-[#6b7487]"
                    }`}
                    strokeWidth={1.5}
                  />
                </span>
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Mobile drawer account switcher + sign out so narrow screens stay clean */}
        <div className="mt-6 border-t border-slate-900/8 pt-4 lg:hidden space-y-2">
          {isAdmin && (
            <Link
              href={inAdminArea ? "/dashboard" : "/admin"}
              onClick={() => setMobileOpen(false)}
              className="flex h-10 w-full items-center gap-2.5 rounded-lg border border-slate-900/10 bg-[#f5f7fa] px-3 text-sm font-medium text-[#111827] hover:bg-[#eceff4]"
            >
              <ArrowLeftRight className="h-4 w-4 text-[#0369a1]" strokeWidth={1.5} />
              <span>
                {inAdminArea ? "Switch to employee view" : "Switch to admin console"}
              </span>
            </Link>
          )}
          <button
            type="button"
            disabled={signingOut}
            onClick={handleLogout}
            className="flex h-10 w-full items-center gap-2.5 rounded-lg border border-slate-900/10 bg-white px-3 text-sm font-medium text-[#4b5565] hover:bg-red-50 hover:text-red-700 hover:border-red-200 disabled:opacity-60 cursor-pointer"
          >
            {signingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
            ) : (
              <LogOut className="h-4 w-4" strokeWidth={1.5} />
            )}
            <span>{signingOut ? "Signing out" : "Sign out"}</span>
          </button>
        </div>
      </div>

      {/* User account footer */}
      <div className="border-t border-slate-900/8 p-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#eceff4] font-mono text-xs font-medium text-[#111827]">
            {initials || "U"}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-sm font-medium text-[#111827]">
              {user.name}
            </div>
            <div className="truncate text-xs text-[#6b7487]">
              {user.department || (isAdmin ? "Administrator" : "Employee")}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f5f7fa]">
      {/* Desktop fixed sidebar (256px) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block no-print">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-[#111827]/40 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-lg animate-sheet-in">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main content column */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Quiet top bar: 56px mobile, 64px desktop */}
        <header className="sticky top-0 z-20 flex h-14 lg:h-16 items-center justify-between gap-3 border-b border-slate-900/8 bg-white/95 px-4 sm:px-6 lg:px-8 backdrop-blur-xs no-print">
          {/* Left: mobile menu + brand, desktop current section context */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-900/10 bg-white text-[#4b5565] hover:bg-[#eceff4] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" strokeWidth={1.5} />
            </button>

            <Link
              href={isAdmin ? "/admin" : "/dashboard"}
              className="flex lg:hidden items-center gap-2 min-w-0"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt="ReliSource"
                className="h-5 w-auto shrink-0 object-contain"
              />
              <span className="truncate text-sm font-semibold text-[#111827]">
                {ORG_NAME}
              </span>
            </Link>

            <div className="hidden lg:flex items-center gap-2 text-sm text-[#4b5565]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0369a1]" />
              <span className="font-medium text-[#111827]">
                {activeNavItem?.label || (inAdminArea ? "Admin console" : "My training")}
              </span>
            </div>
          </div>

          {/* Right: uncluttered controls */}
          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && inAdminArea && (
              <Link
                href="/admin/settings"
                className={`lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border ${
                  pathname.startsWith("/admin/settings")
                    ? "border-[#0369a1]/30 bg-[#0369a1]/[0.08] text-[#0369a1]"
                    : "border-slate-900/10 bg-white text-[#4b5565] hover:bg-[#eceff4]"
                }`}
                aria-label="Settings"
                title="Settings"
              >
                <Settings className="h-4 w-4" strokeWidth={1.5} />
              </Link>
            )}
            {isAdmin && (
              <Link
                href={inAdminArea ? "/dashboard" : "/admin"}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-900/10 bg-white px-2.5 sm:px-3 text-xs font-medium text-[#111827] hover:bg-[#eceff4] whitespace-nowrap"
                title={inAdminArea ? "Switch to employee view" : "Switch to admin console"}
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-[#0369a1]" strokeWidth={1.5} />
                <span className="hidden sm:inline">
                  {inAdminArea ? "Employee view" : "Admin console"}
                </span>
                <span className="sm:hidden">
                  {inAdminArea ? "Employee" : "Admin"}
                </span>
              </Link>
            )}

            <button
              type="button"
              disabled={signingOut}
              onClick={handleLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-900/10 bg-white px-2.5 sm:px-3 text-xs font-medium text-[#4b5565] hover:bg-[#eceff4] hover:text-[#111827] disabled:opacity-60 whitespace-nowrap cursor-pointer"
              aria-label="Sign out"
            >
              {signingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
              ) : (
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
              <span className="hidden sm:inline">
                {signingOut ? "Signing out" : "Sign out"}
              </span>
            </button>
          </div>
        </header>

        {/* Fluid content container with extra bottom clearance for mobile bottom nav */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:py-8">
          {children}
        </main>
      </div>

      {/* Mobile bottom tab bar (5 core thumb-reachable tabs; Settings in header & drawer) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-900/10 bg-white/95 backdrop-blur-xs lg:hidden no-print pb-[env(safe-area-inset-bottom)]"
      >
        <div
          className={`mx-auto grid h-16 max-w-lg ${
            navItems.filter(
              (i) =>
                i.href !== "/admin/settings" && i.href !== "/admin/policies"
            ).length === 5
              ? "grid-cols-5"
              : "grid-cols-2"
          }`}
        >
          {navItems
            .filter(
              (i) =>
                i.href !== "/admin/settings" && i.href !== "/admin/policies"
            )
            .map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium ${
                  active ? "text-[#0369a1]" : "text-[#6b7487]"
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 left-3 right-3 h-0.5 rounded-full bg-[#0369a1]"
                  />
                )}
                <Icon className="h-4 w-4" strokeWidth={active ? 1.8 : 1.5} />
                <span className="truncate max-w-full">{item.shortLabel}</span>
              </Link>
            );
          })}

          {/* On employee view for admins, give a second bottom tab back to Admin; for non-admins show Sign out */}
          {navItems.length === 1 &&
            (isAdmin ? (
              <Link
                href="/admin"
                className="flex flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium text-[#6b7487]"
              >
                <ArrowLeftRight className="h-4 w-4" strokeWidth={1.5} />
                <span>Admin</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleLogout}
                disabled={signingOut}
                className="flex flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium text-[#6b7487] cursor-pointer"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.5} />
                <span>Sign out</span>
              </button>
            ))}
        </div>
      </nav>
    </div>
  );
}
