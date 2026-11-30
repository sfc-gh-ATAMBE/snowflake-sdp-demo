"use client";
import { ReactNode } from "react";
import { ScopeProvider } from "@/lib/client";
import { Shell } from "@/components/shell";

export function Providers({ children }: { children: ReactNode }) {
  return <ScopeProvider><Shell>{children}</Shell></ScopeProvider>;
}
