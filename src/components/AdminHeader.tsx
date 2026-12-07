"use client";

import React from "react";
import { useUser } from "@clerk/nextjs";
import { BarChart3, Building2, ShieldCheck, Stethoscope } from "lucide-react";

import PortalNavbar, { ADMIN_NAV_LINKS } from "@/components/PortalNavbar";
import type { Account, ProfileMenuItem } from "@/components/kokonutui/profile-dropdown";

interface AdminHeaderProps {
  activeTab: "overview" | "hospitals" | "doctors";
  action?: React.ReactNode;
}

export default function AdminHeader({ activeTab, action }: AdminHeaderProps) {
  const { user } = useUser();

  const adminAccount: Account = {
    id: "admin-main",
    name: user?.fullName || "System Administrator",
    email: user?.primaryEmailAddress?.emailAddress || "admin@mediqueue.org",
    initials: user?.firstName?.charAt(0) || "AD",
    plan: "Admin",
  };

  const adminMenuItems: ProfileMenuItem[] = [
    { label: "Admin Dashboard", icon: <BarChart3 className="size-4" />, href: "/admin" },
    { label: "Hospitals", icon: <Building2 className="size-4" />, href: "/admin/hospitals" },
    { label: "Doctors", icon: <Stethoscope className="size-4" />, href: "/admin/doctors" },
    { label: "HIPAA Security", icon: <ShieldCheck className="size-4" />, value: "Active" },
  ];

  return (
    <PortalNavbar
      links={ADMIN_NAV_LINKS}
      activeKey={activeTab}
      brandHref="/"
      brandSub="Admin"
      profileAccounts={[adminAccount]}
      profileMenuItems={adminMenuItems}
      rightAction={
        <div className="flex items-center gap-2">
          {action}
          <div className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EBF7F5] border border-[#D4ECE6] text-[11px] font-semibold text-[#0D7A64]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>Live</span>
          </div>
        </div>
      }
    />
  );
}
