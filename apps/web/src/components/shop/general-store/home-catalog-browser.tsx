"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { PublicCatalogCategory, PublicCatalogItem, PublicShop } from "@chowk/shared";
import { Container } from "../../ui/container";
import { localized } from "../../../lib/shop-helpers";
import { ShopItemCard } from "../shared/item-card";

export function HomeCatalogBrowser({
  slug,
  lang,
  categories,
  displayedItems,
  catalogItems,
  featuredTitle,
  viewCatalogLabel,
  catalogHref,
  allLabel,
  fallbackIcon,
}: {
  slug: string;
  lang: string;
  categories: PublicCatalogCategory[];
  displayedItems: PublicShop["featuredItems"];
  catalogItems: PublicCatalogItem[];
  featuredTitle: string;
  viewCatalogLabel: string;
  catalogHref: string;
  allLabel?: string;
  fallbackIcon?: "bag" | "utensils";
}) {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId) ?? null,
    [categories, selectedCategoryId],
  );

  const filteredItems = useMemo(() => {
    if (!selectedCategoryId) return displayedItems;
    return catalogItems.filter((item) => item.available && item.categoryId === selectedCategoryId);
  }, [catalogItems, displayedItems, selectedCategoryId]);

  const sectionTitle = selectedCategory ? localized(selectedCategory.name, lang) : featuredTitle;
  const viewMoreHref = selectedCategory
    ? `${catalogHref}#cat-${selectedCategory.id}`
    : `/${slug}/catalog?lang=${lang}`;

  return (
    <>
      {categories.length > 0 ? (
        <section
          aria-label={lang === "ne" ? "श्रेणीहरू" : "Categories"}
          className="border-b border-border bg-background py-4 sm:py-5"
        >
          <Container>
            <div className="flex gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                aria-pressed={selectedCategoryId === null}
                onClick={() => setSelectedCategoryId(null)}
                className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  selectedCategoryId === null
                    ? "border-primary bg-accent-surface text-primary-text"
                    : "border-border bg-card text-foreground hover:border-primary hover:bg-accent-surface hover:text-primary-text"
                }`}
              >
                {allLabel ?? (lang === "ne" ? "सबै सामान" : "All items")}
              </button>
              {categories.map((cat) => {
                const active = selectedCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedCategoryId(cat.id)}
                    className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      active
                        ? "border-primary bg-accent-surface text-primary-text"
                        : "border-border bg-card text-foreground hover:border-primary hover:bg-accent-surface hover:text-primary-text"
                    }`}
                  >
                    {localized(cat.name, lang)}
                  </button>
                );
              })}
            </div>
          </Container>
        </section>
      ) : null}

      {filteredItems.length > 0 || selectedCategory ? (
        <section className="py-6 sm:py-8">
          <Container>
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-semibold text-foreground sm:text-2xl">
                  {sectionTitle}
                </h2>
                <Link
                  href={viewMoreHref}
                  className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
                >
                  {viewCatalogLabel}
                </Link>
              </div>
              {filteredItems.length > 0 ? (
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                  {filteredItems.map((item, idx) => (
                    <ShopItemCard
                      key={
                        "id" in item && typeof item.id === "string"
                          ? item.id
                          : `${item.sortOrder}-${idx}`
                      }
                      item={item}
                      lang={lang}
                      fallbackIcon={fallbackIcon}
                    />
                  ))}
                </div>
              ) : (
                <p className="rounded-2xl border border-border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
                  {lang === "ne"
                    ? "यस श्रेणीमा अहिले कुनै सामान उपलब्ध छैन।"
                    : "No items available in this category yet."}
                </p>
              )}
            </div>
          </Container>
        </section>
      ) : null}
    </>
  );
}
