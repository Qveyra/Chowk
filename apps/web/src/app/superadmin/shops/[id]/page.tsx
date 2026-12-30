"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { templateHas } from "@chowk/shared";
import { ShopProfileEditor } from "../../../../components/admin/shop-profile-editor";
import { Badge } from "../../../../components/ui/badge";
import { Button } from "../../../../components/ui/button";
import { EmptyState } from "../../../../components/ui/empty-state";
import { PageHeader } from "../../../../components/ui/page-header";
import { PageLoader } from "../../../../components/ui/page-loader";
import { formatShopStatus, formatTemplateType } from "../../../../lib/admin-formatters";
import type { ShopRecord } from "../../../../lib/admin-types";
import { useAuth } from "../../../../lib/auth-context";

export default function SuperadminShopDetailPage() {
  const params = useParams<{ id: string }>();
  const { authedFetch } = useAuth();

  const shopQuery = useQuery({
    queryKey: ["superadmin", "shops", params.id],
    queryFn: () => authedFetch<ShopRecord>(`shops/${params.id}`),
  });

  if (shopQuery.isLoading) {
    return <PageLoader label="Loading shop..." fullScreen={false} />;
  }

  const shop = shopQuery.data?.data;
  if (!shop) {
    return (
      <div className="mx-auto max-w-4xl">
        <EmptyState
          title="Shop not found"
          description="The shop you are looking for does not exist or was deleted."
          action={
            <Link href="/superadmin/shops">
              <Button variant="secondary" className="min-h-11 rounded-xl px-4 py-2 text-sm">
                All shops
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  const statusVariant =
    shop.status === "ACTIVE" ? "success" : shop.status === "DRAFT" ? "warning" : "danger";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title={shop.name.en}
        slug={shop.slug}
        badges={
          <>
            <Badge>{formatTemplateType(shop.templateType)}</Badge>
            <Badge variant={statusVariant}>{formatShopStatus(shop.status)}</Badge>
          </>
        }
        actions={
          <>
            <a
              href={`/${shop.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            >
              <span>View site</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
            {shop.templateType === "MENU_QR" ? (
              <a
                href={process.env.NEXT_PUBLIC_MENU_URL || "https://menu.qveyra.com"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-input bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              >
                <span>Menu</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            ) : null}
            {templateHas(shop.templateType, "tracking") ? (
              <a
                href={process.env.NEXT_PUBLIC_TRACKIT_URL || "https://trackit.qveyra.com"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-input bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              >
                <span>Track</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            ) : null}
            <Link
              href="/superadmin/shops"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-input bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>All shops</span>
            </Link>
          </>
        }
      />

      <Suspense fallback={<PageLoader label="Loading editor..." fullScreen={false} />}>
        <ShopProfileEditor shop={shop} mode="superadmin" />
      </Suspense>
    </div>
  );
}
