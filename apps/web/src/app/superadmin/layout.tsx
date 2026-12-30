"use client";

import type { ReactNode } from "react";
import { SuperadminShell } from "../../components/superadmin/superadmin-shell";

export default function SuperadminLayout({ children }: { children: ReactNode }) {
  return <SuperadminShell>{children}</SuperadminShell>;
}
