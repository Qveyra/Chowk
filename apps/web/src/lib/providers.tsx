"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { useState, Suspense, type ReactNode } from "react";
import { AuthProvider } from "./auth-context";
import { NavigationProgress } from "../components/ui/navigation-progress";
import { ToastProvider } from "../components/ui/toast";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <NextThemesProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
      >
        <ToastProvider>
          <Suspense fallback={null}>
            <NavigationProgress />
          </Suspense>
          <AuthProvider>{children}</AuthProvider>
        </ToastProvider>
      </NextThemesProvider>
    </QueryClientProvider>
  );
}
