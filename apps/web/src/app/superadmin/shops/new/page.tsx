"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BUSINESS_TYPES,
  RESERVED_SLUGS,
  ShopStatus,
  TemplateType,
  validateSlug,
  type BusinessType,
} from "@chowk/shared";
import { Button } from "../../../../components/ui/button";
import { Card } from "../../../../components/ui/card";
import { Input } from "../../../../components/ui/input";
import { Select } from "../../../../components/ui/select";
import { Switch } from "../../../../components/ui/switch";
import { useToast } from "../../../../components/ui/toast";
import type { CreateShopInput, ShopRecord } from "../../../../lib/admin-types";
import { useAuth } from "../../../../lib/auth-context";
import { extractFieldErrors, friendlyErrorMessage } from "../../../../lib/error-helpers";

const TEMPLATE_CARDS: Array<{
  type: `${TemplateType}`;
  title: string;
  summary: string;
}> = [
  {
    type: "GENERAL",
    title: "General",
    summary:
      "Static shop listing managed by a superadmin. No shop admin login; full footer with map, hours, and socials.",
  },
  {
    type: "TRACKING",
    title: "Tracking",
    summary: "Details page only for now. Menu and tracking are coming later.",
  },
  {
    type: "MENU_QR",
    title: "Menu QR",
    summary: "Details page only for now. Menu and tracking are coming later.",
  },
];

function slugifyShopName(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
    .replace(/-+$/, "");
}

export default function NewShopPage() {
  const { authedFetch } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [templateType, setTemplateType] = useState<`${TemplateType}`>("GENERAL");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [nameEn, setNameEn] = useState("");
  const [nameNe, setNameNe] = useState("");
  const [businessTypes, setBusinessTypes] = useState<BusinessType[]>(["KIRANA"]);
  const [status, setStatus] = useState<`${ShopStatus}`>("ACTIVE");

  const [includeAdmin, setIncludeAdmin] = useState(false);
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminPhone, setAdminPhone] = useState("");

  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [slugTaken, setSlugTaken] = useState(false);
  const [checkingSlug, setCheckingSlug] = useState(false);

  const normalizedSlug = slug.trim().toLowerCase();
  const slugCheck = normalizedSlug ? validateSlug(normalizedSlug) : null;
  const formatOrReservedError =
    slugCheck && !slugCheck.valid
      ? slugCheck.reason === "RESERVED"
        ? `Slug is reserved. Reserved: ${RESERVED_SLUGS.slice(0, 8).join(", ")}...`
        : "Use 2-50 lowercase letters, numbers, and single hyphens."
      : undefined;
  const liveSlugError =
    formatOrReservedError ?? (slugTaken ? "This shop slug is already taken." : undefined);

  useEffect(() => {
    setSlugTaken(false);
    if (!normalizedSlug || formatOrReservedError) {
      setCheckingSlug(false);
      return;
    }
    const controller = new AbortController();
    setCheckingSlug(true);
    const timer = setTimeout(() => {
      authedFetch<ShopRecord[]>(`shops?q=${encodeURIComponent(normalizedSlug)}&limit=50`, {
        signal: controller.signal,
      })
        .then((res) => {
          if (!controller.signal.aborted) {
            setSlugTaken(res.data.some((s) => s.slug === normalizedSlug));
            setCheckingSlug(false);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setCheckingSlug(false);
          }
        });
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [authedFetch, formatOrReservedError, normalizedSlug]);

  const focusFirstError = (errors: Record<string, string>) => {
    const order: Array<[string, string]> = [
      ["name.en", "new-shop-name-en"],
      ["name", "new-shop-name-en"],
      ["slug", "new-shop-slug"],
      ["name.ne", "new-shop-name-ne"],
      ["admin.name", "new-shop-admin-name"],
      ["admin.email", "new-shop-admin-email"],
      ["admin.password", "new-shop-admin-password"],
      ["admin.phone", "new-shop-admin-phone"],
    ];
    for (const [key, id] of order) {
      if (errors[key]) {
        requestAnimationFrame(() => {
          document.getElementById(id)?.focus();
        });
        return;
      }
    }
    requestAnimationFrame(() => {
      const firstInvalid = document.querySelector<HTMLElement>('[aria-invalid="true"]');
      firstInvalid?.focus();
    });
  };

  const createMutation = useMutation({
    mutationFn: (payload: CreateShopInput) =>
      authedFetch<ShopRecord>("shops", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: (res) => {
      const shopId = String(res.data._id);
      queryClient.setQueryData(["superadmin", "shops", shopId], res);
      queryClient.invalidateQueries({ queryKey: ["superadmin", "shops"] });
      showToast("Shop created.", "success");
      router.replace(`/superadmin/shops/${shopId}`);
    },
    onError: (error) => {
      const mapped = extractFieldErrors(error);
      setFieldErrors(mapped);
      setFormError(friendlyErrorMessage(error, "Unable to create shop."));
      focusFirstError(mapped);
    },
  });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const nextErrors: Record<string, string> = {};
    if (!nameEn.trim()) {
      nextErrors["name.en"] = "Shop name (English) is required.";
    }
    if (!normalizedSlug) {
      nextErrors.slug = "Slug is required.";
    } else if (liveSlugError) {
      nextErrors.slug = liveSlugError;
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setFormError(Object.values(nextErrors)[0] ?? "Please check your input.");
      focusFirstError(nextErrors);
      return;
    }

    try {
      const checkRes = await authedFetch<ShopRecord[]>(
        `shops?q=${encodeURIComponent(normalizedSlug)}&limit=50`,
      );
      if (checkRes.data.some((s) => s.slug === normalizedSlug)) {
        const takenErr = { slug: "This shop slug is already taken." };
        setSlugTaken(true);
        setFieldErrors(takenErr);
        setFormError(takenErr.slug);
        focusFirstError(takenErr);
        return;
      }
    } catch {
      // Allow server submit to handle if pre-check network fails
    }

    const payload: CreateShopInput = {
      slug: normalizedSlug,
      name: { en: nameEn.trim(), ne: nameNe.trim() },
      templateType,
      businessType: businessTypes[0],
      businessTypes,
      status,
    };

    if (templateType !== "GENERAL" && includeAdmin) {
      payload.admin = {
        name: adminName.trim(),
        email: adminEmail.trim(),
        password: adminPassword,
        ...(adminPhone.trim() ? { phone: adminPhone.trim() } : {}),
      };
    }

    createMutation.mutate(payload);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">New shop</h1>
          <p className="text-sm text-muted-foreground">
            Choose a template and configure basic shop details.
          </p>
        </div>
        <Link href="/superadmin/shops">
          <Button variant="secondary">Back to shops</Button>
        </Link>
      </div>

      {formError ? (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/30 bg-card px-4 py-3 text-sm font-medium text-destructive"
        >
          {formError}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="space-y-4">
          <h2 className="text-lg font-bold">1. Choose template</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {TEMPLATE_CARDS.map((card) => {
              const selected = templateType === card.type;
              return (
                <button
                  key={card.type}
                  type="button"
                  onClick={() => {
                    setTemplateType(card.type);
                    if (card.type === "GENERAL") setIncludeAdmin(false);
                  }}
                  aria-pressed={selected}
                  className={`flex min-h-11 flex-col gap-1 rounded-xl border p-4 text-left transition-colors ${
                    selected
                      ? "border-primary bg-accent-surface text-primary-text"
                      : "border-border bg-card hover:bg-muted"
                  }`}
                >
                  <span className="text-base font-bold">{card.title}</span>
                  <span className="text-xs leading-relaxed opacity-90">{card.summary}</span>
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-lg font-bold">2. Shop details</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              id="new-shop-name-en"
              label="Shop name (English)"
              required
              value={nameEn}
              onChange={(e) => {
                const nextName = e.target.value;
                setNameEn(nextName);
                if (!slugTouched) {
                  setSlug(slugifyShopName(nextName));
                }
              }}
              error={fieldErrors["name.en"] ?? fieldErrors.name}
            />
            <Input
              id="new-shop-slug"
              label="Slug"
              required
              value={slug}
              onChange={(e) => {
                const nextSlug = e.target.value;
                setSlug(nextSlug);
                setSlugTouched(nextSlug.trim().length > 0);
              }}
              placeholder="my-shop"
              error={fieldErrors.slug ?? liveSlugError}
              hint={
                checkingSlug
                  ? "Checking slug availability..."
                  : "Auto-generated from shop name (editable). Public URL: /{slug}."
              }
            />
            <Input
              id="new-shop-name-ne"
              label="Shop name (Nepali)"
              value={nameNe}
              onChange={(e) => setNameNe(e.target.value)}
              error={fieldErrors["name.ne"]}
            />
            <Select
              label="Initial status"
              value={status}
              onChange={(e) => setStatus(e.target.value as `${ShopStatus}`)}
              error={fieldErrors.status}
              options={Object.values(ShopStatus).map((s) => ({ value: s, label: s }))}
            />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium text-foreground">
              Shop categories
              <span className="ml-0.5 text-destructive" aria-hidden="true">
                *
              </span>{" "}
              <span className="font-normal text-muted-foreground">(Select one or more)</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {BUSINESS_TYPES.map((category) => {
                const selected = businessTypes.includes(category);
                return (
                  <button
                    key={category}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setBusinessTypes((prev) =>
                        prev.includes(category)
                          ? prev.length > 1
                            ? prev.filter((c) => c !== category)
                            : prev
                          : [...prev, category],
                      )
                    }
                    className={`inline-flex min-h-11 items-center rounded-lg border px-3.5 py-2 text-sm font-semibold transition-colors ${
                      selected
                        ? "border-primary bg-accent-surface text-primary-text"
                        : "border-border bg-card text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>
            {fieldErrors.businessTypes ? (
              <p className="text-xs font-medium text-destructive">{fieldErrors.businessTypes}</p>
            ) : null}
          </div>
        </Card>

        {templateType !== "GENERAL" ? (
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold">3. Optional shop admin</h2>
              <Switch
                checked={includeAdmin}
                onChange={setIncludeAdmin}
                label="Create shop admin user"
              />
            </div>

            {includeAdmin ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Admin name"
                  required
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  error={fieldErrors["admin.name"]}
                />
                <Input
                  label="Admin email"
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  error={fieldErrors["admin.email"]}
                />
                <Input
                  label="Admin password"
                  type="password"
                  required
                  minLength={8}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  error={fieldErrors["admin.password"]}
                  hint="Minimum 8 characters."
                />
                <Input
                  label="Admin phone (optional)"
                  value={adminPhone}
                  onChange={(e) => setAdminPhone(e.target.value)}
                  error={fieldErrors["admin.phone"]}
                  placeholder="+977 9800000000"
                />
              </div>
            ) : null}
          </Card>
        ) : null}

        <div className="flex justify-end gap-3">
          <Link href="/superadmin/shops">
            <Button variant="secondary">Cancel</Button>
          </Link>
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? "Creating..." : "Create shop"}
          </Button>
        </div>
      </form>
    </div>
  );
}
