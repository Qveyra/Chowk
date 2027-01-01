"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BUSINESS_TYPES,
  ShopStatus,
  isValidHexColor,
  normalizeHexColor,
  templateHas,
  validateSlug,
  type BusinessType,
} from "@chowk/shared";
import { Copy } from "lucide-react";
import {
  formatBusinessType,
  formatShopStatus,
  formatTemplateType,
} from "../../lib/admin-formatters";
import type { ShopHoursItem, ShopRecord, UpdateShopInput } from "../../lib/admin-types";
import { useAuth } from "../../lib/auth-context";
import { extractFieldErrors, friendlyErrorMessage } from "../../lib/error-helpers";
import { extractCoordsFromMapUrl, googleMapsEmbedSrc } from "../../lib/shop-helpers";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { ConfirmDialog } from "../ui/dialog";
import { FormSection } from "../ui/form-section";
import { Input } from "../ui/input";
import { LocalizedField } from "../ui/localized-field";
import { SaveBar } from "../ui/save-bar";
import { Select } from "../ui/select";
import { Switch } from "../ui/switch";
import { Tabs, type TabItem } from "../ui/tabs";
import { useToast } from "../ui/toast";
import { BrandColorPicker } from "./brand-color-picker";
import { CatalogEditor } from "./catalog-editor";
import { ImageUploadField } from "./image-upload-field";
import { QrGenerator } from "./qr-generator";
import { TemplateSectionsEditor } from "./template-sections-editor";

const DAY_LABELS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function normalizeHours(hours?: ShopHoursItem[]): ShopHoursItem[] {
  return [0, 1, 2, 3, 4, 5, 6].map((day) => {
    const existing = hours?.find((h) => h.day === day);
    return {
      day,
      open: existing?.open ?? "09:00",
      close: existing?.close ?? "18:00",
      closed: existing?.closed ?? false,
    };
  });
}

function i18nPair(en: string, ne: string): Record<string, string> | undefined {
  const enTrim = en.trim();
  const neTrim = ne.trim();
  if (!enTrim && !neTrim) return undefined;
  return { en: enTrim, ne: neTrim };
}

function isValidHttpUrlClient(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function isValidPhoneClient(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

export function ShopProfileEditor({
  shop,
  mode,
}: {
  shop: ShopRecord;
  mode: "superadmin" | "admin";
}) {
  const { authedFetch, hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const tabs: TabItem[] = useMemo(
    () =>
      mode === "superadmin"
        ? [
            { id: "basic", label: "Basic" },
            { id: "content", label: "Content" },
            { id: "sections", label: "Sections" },
            { id: "contact", label: "Contact & Location" },
            { id: "hours", label: "Hours" },
            { id: "social", label: "Social & Images" },
            ...(templateHas(shop.templateType, "catalog")
              ? [
                  { id: "catalog", label: "Catalog" },
                  { id: "management-saas", label: "Management SaaS" },
                ]
              : []),
            ...(templateHas(shop.templateType, "tracking")
              ? [{ id: "trackit", label: "TrackIt" }]
              : []),
            ...(templateHas(shop.templateType, "qr") ? [{ id: "qr", label: "QR Codes" }] : []),
            { id: "danger", label: "Danger zone" },
          ]
        : [
            { id: "content", label: "Content" },
            { id: "sections", label: "Sections" },
            { id: "contact", label: "Contact & Location" },
            { id: "hours", label: "Hours" },
            { id: "social", label: "Social & Images" },
            ...(templateHas(shop.templateType, "catalog")
              ? [{ id: "management-saas", label: "Management SaaS" }]
              : []),
            ...(shop.templateType === "TRACKING" ? [{ id: "trackit", label: "TrackIt" }] : []),
          ],
    [mode, shop.templateType],
  );

  const validTabIds = useMemo(() => new Set(tabs.map((t) => t.id)), [tabs]);
  const rawTab = searchParams.get("tab") ?? "";
  const activeTab = validTabIds.has(rawTab) ? rawTab : (tabs[0]?.id ?? "basic");

  const [pendingTab, setPendingTab] = useState<string | null>(null);
  const [pendingBack, setPendingBack] = useState(false);
  const [sectionsDirty, setSectionsDirty] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Basic
  const [slug, setSlug] = useState(shop.slug);
  const [businessTypes, setBusinessTypes] = useState<BusinessType[]>(() =>
    shop.businessTypes?.length ? shop.businessTypes : [shop.businessType],
  );
  const [status, setStatus] = useState<`${ShopStatus}`>(shop.status);
  const [defaultLanguage, setDefaultLanguage] = useState(shop.defaultLanguage || "en");
  const [enableNepali, setEnableNepali] = useState(shop.enabledLanguages.includes("ne"));
  const [themeColor, setThemeColor] = useState(shop.themeColor ?? "");

  // Content (no whatWeDo / story — Sections is the only editor)
  const [nameEn, setNameEn] = useState(shop.name.en ?? "");
  const [nameNe, setNameNe] = useState(shop.name.ne ?? "");
  const [shortEn, setShortEn] = useState(shop.shortDescription?.en ?? "");
  const [shortNe, setShortNe] = useState(shop.shortDescription?.ne ?? "");
  const [welcomeEn, setWelcomeEn] = useState(shop.welcome?.en ?? "");
  const [welcomeNe, setWelcomeNe] = useState(shop.welcome?.ne ?? "");
  const [aboutEn, setAboutEn] = useState(shop.about?.en ?? "");
  const [aboutNe, setAboutNe] = useState(shop.about?.ne ?? "");

  // Contact & Location
  const [phone, setPhone] = useState(shop.contact?.phone ?? "");
  const [whatsapp, setWhatsapp] = useState(shop.contact?.whatsapp ?? "");
  const [email, setEmail] = useState(shop.contact?.email ?? "");
  const [addrEn, setAddrEn] = useState(shop.location?.address?.en ?? "");
  const [addrNe, setAddrNe] = useState(shop.location?.address?.ne ?? "");
  const [mapUrl, setMapUrl] = useState(shop.location?.mapUrl ?? "");

  // Hours
  const [hours, setHours] = useState<ShopHoursItem[]>(() => normalizeHours(shop.openingHours));

  // Social & Images
  const [facebook, setFacebook] = useState(shop.social?.facebook ?? "");
  const [instagram, setInstagram] = useState(shop.social?.instagram ?? "");
  const [tiktok, setTiktok] = useState(shop.social?.tiktok ?? "");
  const [website, setWebsite] = useState(shop.social?.website ?? "");
  const [googleReviewUrl, setGoogleReviewUrl] = useState(shop.googleReviewUrl ?? "");
  const [logoUrl, setLogoUrl] = useState(shop.logoUrl ?? "");
  const [heroImageUrl, setHeroImageUrl] = useState(shop.heroImageUrl ?? "");

  // TrackIt integration
  const [trackitOrgSlug, setTrackitOrgSlug] = useState(shop.trackitOrgSlug ?? "");
  const [trackitApiKey, setTrackitApiKey] = useState("");
  // Management SaaS integration
  const [managementSaasSlug, setManagementSaasSlug] = useState(shop.managementSaasSlug ?? "");
  const [managementSaasApiKey, setManagementSaasApiKey] = useState("");

  // Danger zone
  const [confirmSuspend, setConfirmSuspend] = useState(false);
  const [confirmReactivate, setConfirmReactivate] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const patchEndpoint = mode === "superadmin" ? `shops/${shop._id}` : "shop";
  const canEditProfile =
    mode === "superadmin" ? hasPermission("shops:update") : hasPermission("shop-profile:update");

  // Reset helpers
  const syncBasic = (target: ShopRecord) => {
    setSlug(target.slug);
    setBusinessTypes(target.businessTypes?.length ? target.businessTypes : [target.businessType]);
    setStatus(target.status);
    setDefaultLanguage(target.defaultLanguage || "en");
    setEnableNepali(target.enabledLanguages.includes("ne"));
    setThemeColor(target.themeColor ?? "");
    setFieldErrors({});
  };

  const syncContent = (target: ShopRecord) => {
    setNameEn(target.name.en ?? "");
    setNameNe(target.name.ne ?? "");
    setShortEn(target.shortDescription?.en ?? "");
    setShortNe(target.shortDescription?.ne ?? "");
    setWelcomeEn(target.welcome?.en ?? "");
    setWelcomeNe(target.welcome?.ne ?? "");
    setAboutEn(target.about?.en ?? "");
    setAboutNe(target.about?.ne ?? "");
    setFieldErrors({});
  };

  const syncContact = (target: ShopRecord) => {
    setPhone(target.contact?.phone ?? "");
    setWhatsapp(target.contact?.whatsapp ?? "");
    setEmail(target.contact?.email ?? "");
    setAddrEn(target.location?.address?.en ?? "");
    setAddrNe(target.location?.address?.ne ?? "");
    setMapUrl(target.location?.mapUrl ?? "");
    setFieldErrors({});
  };

  const syncHours = (target: ShopRecord) => {
    setHours(normalizeHours(target.openingHours));
    setFieldErrors({});
  };

  const syncSocial = (target: ShopRecord) => {
    setFacebook(target.social?.facebook ?? "");
    setInstagram(target.social?.instagram ?? "");
    setTiktok(target.social?.tiktok ?? "");
    setWebsite(target.social?.website ?? "");
    setGoogleReviewUrl(target.googleReviewUrl ?? "");
    setLogoUrl(target.logoUrl ?? "");
    setHeroImageUrl(target.heroImageUrl ?? "");
    setFieldErrors({});
  };

  const syncTrackit = (target: ShopRecord) => {
    setTrackitOrgSlug(target.trackitOrgSlug ?? "");
    setTrackitApiKey("");
    setFieldErrors({});
  };
  const syncManagementSaas = (target: ShopRecord) => {
    setManagementSaasSlug(target.managementSaasSlug ?? "");
    setManagementSaasApiKey("");
    setFieldErrors({});
  };

  const resetBasic = () => syncBasic(shop);
  const resetContent = () => syncContent(shop);
  const resetContact = () => syncContact(shop);
  const resetHours = () => syncHours(shop);
  const resetSocial = () => syncSocial(shop);
  const resetTrackit = () => syncTrackit(shop);
  const resetManagementSaas = () => syncManagementSaas(shop);

  // Dirty checks per tab
  const basicDirty =
    canEditProfile &&
    (slug !== shop.slug ||
      status !== shop.status ||
      defaultLanguage !== (shop.defaultLanguage || "en") ||
      enableNepali !== shop.enabledLanguages.includes("ne") ||
      themeColor !== (shop.themeColor ?? "") ||
      JSON.stringify(businessTypes) !==
        JSON.stringify(shop.businessTypes?.length ? shop.businessTypes : [shop.businessType]));

  const contentDirty =
    canEditProfile &&
    (nameEn !== (shop.name.en ?? "") ||
      nameNe !== (shop.name.ne ?? "") ||
      shortEn !== (shop.shortDescription?.en ?? "") ||
      shortNe !== (shop.shortDescription?.ne ?? "") ||
      welcomeEn !== (shop.welcome?.en ?? "") ||
      welcomeNe !== (shop.welcome?.ne ?? "") ||
      aboutEn !== (shop.about?.en ?? "") ||
      aboutNe !== (shop.about?.ne ?? ""));

  const contactDirty =
    canEditProfile &&
    (phone !== (shop.contact?.phone ?? "") ||
      whatsapp !== (shop.contact?.whatsapp ?? "") ||
      email !== (shop.contact?.email ?? "") ||
      addrEn !== (shop.location?.address?.en ?? "") ||
      addrNe !== (shop.location?.address?.ne ?? "") ||
      mapUrl !== (shop.location?.mapUrl ?? ""));

  const hoursDirty =
    canEditProfile && JSON.stringify(hours) !== JSON.stringify(normalizeHours(shop.openingHours));

  const socialDirty =
    canEditProfile &&
    (facebook !== (shop.social?.facebook ?? "") ||
      instagram !== (shop.social?.instagram ?? "") ||
      tiktok !== (shop.social?.tiktok ?? "") ||
      website !== (shop.social?.website ?? "") ||
      googleReviewUrl !== (shop.googleReviewUrl ?? "") ||
      logoUrl !== (shop.logoUrl ?? "") ||
      heroImageUrl !== (shop.heroImageUrl ?? ""));

  const trackitDirty =
    canEditProfile &&
    (trackitOrgSlug !== (shop.trackitOrgSlug ?? "") || trackitApiKey.trim().length > 0);
  const managementSaasDirty =
    canEditProfile &&
    (managementSaasSlug !== (shop.managementSaasSlug ?? "") ||
      managementSaasApiKey.trim().length > 0);

  const isCurrentTabDirty =
    (activeTab === "basic" && basicDirty) ||
    (activeTab === "content" && contentDirty) ||
    (activeTab === "sections" && sectionsDirty) ||
    (activeTab === "contact" && contactDirty) ||
    (activeTab === "hours" && hoursDirty) ||
    (activeTab === "social" && socialDirty) ||
    (activeTab === "trackit" && trackitDirty) ||
    (activeTab === "management-saas" && managementSaasDirty);

  const navigateToTab = (nextTab: string) => {
    const next = new URLSearchParams(searchParams.toString());
    if (nextTab === tabs[0]?.id) {
      next.delete("tab");
    } else {
      next.set("tab", nextTab);
    }
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const handleTabChange = (nextTab: string) => {
    if (nextTab === activeTab) return;
    if (isCurrentTabDirty) {
      setPendingTab(nextTab);
      return;
    }
    navigateToTab(nextTab);
  };

  const discardCurrentTab = () => {
    if (activeTab === "basic") resetBasic();
    else if (activeTab === "content") resetContent();
    else if (activeTab === "contact") resetContact();
    else if (activeTab === "hours") resetHours();
    else if (activeTab === "social") resetSocial();
    else if (activeTab === "trackit") resetTrackit();
    else if (activeTab === "management-saas") resetManagementSaas();
  };

  useEffect(() => {
    setFieldErrors({});
  }, [activeTab]);

  useEffect(() => {
    if (!isCurrentTabDirty) return;
    const currentUrl = window.location.href;
    window.history.pushState({ dirtyGuard: true }, "", currentUrl);
    const onPopState = (event: PopStateEvent) => {
      event.stopImmediatePropagation();
      window.history.pushState({ dirtyGuard: true }, "", currentUrl);
      setPendingBack(true);
    };
    window.addEventListener("popstate", onPopState, { capture: true });
    return () => window.removeEventListener("popstate", onPopState, { capture: true });
  }, [isCurrentTabDirty]);

  const saveMutation = useMutation({
    mutationFn: (payload: UpdateShopInput) =>
      authedFetch<ShopRecord>(patchEndpoint, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: (res) => {
      setFieldErrors({});
      syncBasic(res.data);
      syncContent(res.data);
      syncContact(res.data);
      syncHours(res.data);
      syncSocial(res.data);
      syncTrackit(res.data);
      syncManagementSaas(res.data);
      queryClient.setQueryData(
        mode === "superadmin" ? ["superadmin", "shops", shop._id] : ["admin", "shop"],
        res,
      );
      queryClient.invalidateQueries({ queryKey: ["superadmin", "shops"] });
      showToast("Shop saved.", "success");
    },
    onError: (err) => {
      setFieldErrors(extractFieldErrors(err));
      showToast(friendlyErrorMessage(err, "Unable to save shop."), "error");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => authedFetch(`shops/${shop._id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["superadmin", "shops"] });
      showToast("Shop deleted.", "success");
      router.push("/superadmin/shops");
    },
    onError: (err) => {
      setConfirmDelete(false);
      showToast(friendlyErrorMessage(err), "error");
    },
  });

  const handleSaveBasic = (e: FormEvent) => {
    e.preventDefault();
    const check = validateSlug(slug.trim().toLowerCase());
    if (!check.valid) {
      setFieldErrors({ slug: "Invalid or reserved slug." });
      return;
    }
    if (businessTypes.length === 0) {
      setFieldErrors({ businessTypes: "Select at least one category." });
      return;
    }
    const trimmedColor = themeColor.trim();
    if (trimmedColor && !isValidHexColor(trimmedColor)) {
      setFieldErrors({ themeColor: "Use a valid 6-digit hex color like #6D28D9." });
      return;
    }
    setFieldErrors({});
    saveMutation.mutate({
      slug: slug.trim().toLowerCase(),
      businessType: businessTypes[0],
      businessTypes,
      status,
      defaultLanguage,
      enabledLanguages: enableNepali ? ["en", "ne"] : ["en"],
      themeColor: trimmedColor ? normalizeHexColor(trimmedColor) : null,
    });
  };

  const handleSaveContent = (e: FormEvent) => {
    e.preventDefault();
    if (!nameEn.trim()) {
      setFieldErrors({ "name.en": "Shop name (English) is required." });
      return;
    }
    setFieldErrors({});
    saveMutation.mutate({
      name: { en: nameEn.trim(), ne: nameNe.trim() },
      shortDescription: i18nPair(shortEn, shortNe),
      welcome: i18nPair(welcomeEn, welcomeNe),
      about: i18nPair(aboutEn, aboutNe),
    });
  };

  const handleSaveContact = (e: FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (phone.trim() && !isValidPhoneClient(phone.trim())) {
      errors["contact.phone"] = "Enter a valid phone number (7–15 digits).";
    }
    if (whatsapp.trim() && !isValidPhoneClient(whatsapp.trim())) {
      errors["contact.whatsapp"] = "Enter a valid WhatsApp number (7–15 digits).";
    }
    if (mapUrl.trim() && !isValidHttpUrlClient(mapUrl.trim())) {
      errors["location.mapUrl"] = "Enter a valid http:// or https:// map URL.";
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    const address = i18nPair(addrEn, addrNe);
    const extractedCoords = mapUrl.trim() ? extractCoordsFromMapUrl(mapUrl.trim()) : null;
    saveMutation.mutate({
      contact: {
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        ...(whatsapp.trim() ? { whatsapp: whatsapp.trim() } : {}),
        ...(email.trim() ? { email: email.trim() } : {}),
      },
      location: {
        ...(address ? { address } : {}),
        ...(mapUrl.trim() ? { mapUrl: mapUrl.trim() } : {}),
        ...(extractedCoords ? { lat: extractedCoords.lat, lng: extractedCoords.lng } : {}),
      },
    });
  };

  const handleSaveHours = (e: FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    for (const row of hours) {
      if (row.closed) continue;
      if (!TIME_RE.test(row.open) || !TIME_RE.test(row.close)) {
        errors[`hours.${row.day}`] = `Enter valid open and close times for ${DAY_LABELS[row.day]}.`;
      } else if (row.open === row.close) {
        errors[`hours.${row.day}`] =
          `Close time must differ from open time for ${DAY_LABELS[row.day]}.`;
      }
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      showToast(Object.values(errors)[0] ?? "Check opening hours.", "error");
      return;
    }
    setFieldErrors({});
    saveMutation.mutate({ openingHours: hours });
  };

  const handleSaveSocial = (e: FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    const urlFields: Array<[string, string, string]> = [
      ["website", website, "Website"],
      ["facebook", facebook, "Facebook"],
      ["instagram", instagram, "Instagram"],
      ["tiktok", tiktok, "TikTok"],
      ["googleReviewUrl", googleReviewUrl, "Google Review URL"],
    ];
    for (const [key, val, label] of urlFields) {
      if (val.trim() && !isValidHttpUrlClient(val.trim())) {
        errors[key] = `${label} must be a valid http:// or https:// URL.`;
      }
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    saveMutation.mutate({
      social: {
        ...(facebook.trim() ? { facebook: facebook.trim() } : {}),
        ...(instagram.trim() ? { instagram: instagram.trim() } : {}),
        ...(tiktok.trim() ? { tiktok: tiktok.trim() } : {}),
        ...(website.trim() ? { website: website.trim() } : {}),
      },
      ...(googleReviewUrl.trim() ? { googleReviewUrl: googleReviewUrl.trim() } : {}),
      ...(logoUrl.trim() ? { logoUrl: logoUrl.trim() } : {}),
      ...(heroImageUrl.trim() ? { heroImageUrl: heroImageUrl.trim() } : {}),
    });
  };

  const copyFirstDayToAll = () => {
    const source = hours[0];
    if (!source) return;
    setHours((prev) =>
      prev.map((row) => ({
        ...row,
        open: source.open,
        close: source.close,
        closed: source.closed,
      })),
    );
    setFieldErrors({});
  };

  return (
    <div className="space-y-6">
      <Tabs tabs={tabs} activeTab={activeTab} onChange={handleTabChange} />

      {activeTab === "basic" && mode === "superadmin" ? (
        <form onSubmit={handleSaveBasic} className="space-y-6">
          <FormSection
            title="Shop identity & settings"
            description="Configure URL slug, lifecycle status, categories, languages, and brand color."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Template"
                value={formatTemplateType(shop.templateType)}
                disabled
                hint="Template cannot be changed after creation."
              />
              <Input
                label="Slug"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                error={fieldErrors.slug}
              />
              <Select
                label="Status"
                value={status}
                onChange={(e) => setStatus(e.target.value as `${ShopStatus}`)}
                options={Object.values(ShopStatus).map((s) => ({
                  value: s,
                  label: formatShopStatus(s),
                }))}
              />
              <Select
                label="Default language"
                value={defaultLanguage}
                onChange={(e) => setDefaultLanguage(e.target.value)}
                options={[
                  { value: "en", label: "English (en)" },
                  { value: "ne", label: "Nepali (ne)" },
                ]}
              />
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">
                Shop categories (ads in these categories are hidden on this shop)
              </p>
              <div className="flex flex-wrap gap-2">
                {BUSINESS_TYPES.map((category) => {
                  const selected = businessTypes.includes(category);
                  return (
                    <button
                      key={category}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setFieldErrors((prev) => ({ ...prev, businessTypes: "" }));
                        setBusinessTypes((prev) => {
                          if (prev.includes(category)) {
                            return prev.length > 1 ? prev.filter((c) => c !== category) : prev;
                          }
                          return [...prev, category];
                        });
                      }}
                      className={`inline-flex min-h-11 items-center rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
                        selected
                          ? "border-primary bg-accent-surface text-primary-text"
                          : "border-border bg-card text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {formatBusinessType(category)}
                    </button>
                  );
                })}
              </div>
              {fieldErrors.businessTypes ? (
                <p className="text-xs font-medium text-destructive">{fieldErrors.businessTypes}</p>
              ) : null}
            </div>

            <div className="pt-1">
              <Switch
                checked={enableNepali}
                onChange={setEnableNepali}
                label="Enable Nepali (ne) on public site"
              />
            </div>

            <BrandColorPicker
              value={themeColor}
              onChange={setThemeColor}
              error={fieldErrors.themeColor}
            />
          </FormSection>

          <SaveBar
            dirty={basicDirty}
            isPending={saveMutation.isPending}
            onDiscard={resetBasic}
            saveLabel="Save basic settings"
          />
        </form>
      ) : null}

      {activeTab === "content" ? (
        <form onSubmit={handleSaveContent} className="space-y-6">
          <FormSection
            title="Storefront copy"
            description="Edit the shop name, welcome banner, and about description. What we do and Our story are edited in Sections."
          >
            <LocalizedField
              label="Shop name"
              required
              enValue={nameEn}
              neValue={nameNe}
              onEnChange={setNameEn}
              onNeChange={setNameNe}
              enableNepali={enableNepali}
              errorEn={fieldErrors["name.en"] ?? fieldErrors.name}
              errorNe={fieldErrors["name.ne"]}
            />
            <LocalizedField
              label="Short description"
              enValue={shortEn}
              neValue={shortNe}
              onEnChange={setShortEn}
              onNeChange={setShortNe}
              enableNepali={enableNepali}
            />
            <LocalizedField
              label="Welcome message"
              multiline
              enValue={welcomeEn}
              neValue={welcomeNe}
              onEnChange={setWelcomeEn}
              onNeChange={setWelcomeNe}
              enableNepali={enableNepali}
            />
            <LocalizedField
              label="About"
              multiline
              enValue={aboutEn}
              neValue={aboutNe}
              onEnChange={setAboutEn}
              onNeChange={setAboutNe}
              enableNepali={enableNepali}
            />
          </FormSection>

          <SaveBar
            dirty={contentDirty}
            isPending={saveMutation.isPending}
            onDiscard={resetContent}
            saveLabel="Save content"
          />
        </form>
      ) : null}

      {activeTab === "sections" ? (
        <TemplateSectionsEditor
          shop={shop}
          enableNepali={enableNepali}
          canEdit={canEditProfile}
          isSaving={saveMutation.isPending}
          onSave={(patch) => saveMutation.mutate(patch)}
          onDirtyChange={setSectionsDirty}
        />
      ) : null}

      {activeTab === "contact" ? (
        <form onSubmit={handleSaveContact} className="space-y-6">
          <FormSection
            title="Contact & location"
            description="Phone numbers, email, street address, and Google Maps link."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+977 9800000000"
                error={fieldErrors["contact.phone"]}
              />
              <Input
                label="WhatsApp"
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="+977 9800000000"
                error={fieldErrors["contact.whatsapp"]}
              />
              <Input
                label="Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={fieldErrors["contact.email"]}
              />
            </div>

            <LocalizedField
              label="Address"
              enValue={addrEn}
              neValue={addrNe}
              onEnChange={setAddrEn}
              onNeChange={setAddrNe}
              enableNepali={enableNepali}
            />

            <div className="space-y-2">
              <Input
                label="Google Maps URL"
                type="url"
                value={mapUrl}
                onChange={(e) => setMapUrl(e.target.value)}
                placeholder="https://maps.google.com/?q=27.7172,85.3240"
                error={fieldErrors["location.mapUrl"]}
                hint="Paste a Google Maps link with coordinates or place query to show an embedded map."
              />
              {(() => {
                const src = googleMapsEmbedSrc({ mapUrl });
                return src ? (
                  <div className="aspect-[16/9] w-full max-w-md overflow-hidden rounded-2xl border border-border">
                    <iframe
                      title="Map preview"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      className="h-full w-full border-0"
                      src={src}
                    />
                  </div>
                ) : null;
              })()}
            </div>
          </FormSection>

          <SaveBar
            dirty={contactDirty}
            isPending={saveMutation.isPending}
            onDiscard={resetContact}
            saveLabel="Save contact & location"
          />
        </form>
      ) : null}

      {activeTab === "hours" ? (
        <form onSubmit={handleSaveHours} className="space-y-6">
          <FormSection
            title="Opening hours"
            description="Set open and close times per day. Overnight hours (close earlier than open) are supported."
            actions={
              canEditProfile ? (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={copyFirstDayToAll}
                  className="min-h-11 rounded-xl px-3.5 py-2 text-xs"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy Sunday to all days</span>
                </Button>
              ) : null
            }
          >
            <div className="divide-y divide-border rounded-2xl border border-border">
              {hours.map((row, idx) => {
                const isOvernight = !row.closed && row.close < row.open;
                const rowError = fieldErrors[`hours.${row.day}`];
                return (
                  <div key={row.day} className="space-y-1.5 px-4 py-3">
                    <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[120px_1fr_1fr_auto]">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {DAY_LABELS[row.day]}
                        </span>
                        {isOvernight ? <Badge variant="warning">Overnight</Badge> : null}
                      </div>
                      <Input
                        aria-label={`${DAY_LABELS[row.day]} open time`}
                        type="time"
                        disabled={row.closed}
                        value={row.open}
                        onChange={(e) => {
                          const next = [...hours];
                          next[idx] = { ...row, open: e.target.value };
                          setHours(next);
                        }}
                      />
                      <Input
                        aria-label={`${DAY_LABELS[row.day]} close time`}
                        type="time"
                        disabled={row.closed}
                        value={row.close}
                        onChange={(e) => {
                          const next = [...hours];
                          next[idx] = { ...row, close: e.target.value };
                          setHours(next);
                        }}
                      />
                      <Switch
                        checked={Boolean(row.closed)}
                        onChange={(closed) => {
                          const next = [...hours];
                          next[idx] = { ...row, closed };
                          setHours(next);
                        }}
                        label="Closed"
                      />
                    </div>
                    {rowError ? (
                      <p className="text-xs font-medium text-destructive">{rowError}</p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </FormSection>

          <SaveBar
            dirty={hoursDirty}
            isPending={saveMutation.isPending}
            onDiscard={resetHours}
            saveLabel="Save hours"
          />
        </form>
      ) : null}

      {activeTab === "social" ? (
        <form onSubmit={handleSaveSocial} className="space-y-6">
          <FormSection
            title="Links"
            description="Public website, social profiles, and Google review link."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Website URL"
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://example.com"
                error={fieldErrors.website}
              />
              <Input
                label="Facebook URL"
                type="url"
                value={facebook}
                onChange={(e) => setFacebook(e.target.value)}
                placeholder="https://facebook.com/..."
                error={fieldErrors.facebook}
              />
              <Input
                label="Instagram URL"
                type="url"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="https://instagram.com/..."
                error={fieldErrors.instagram}
              />
              <Input
                label="TikTok URL"
                type="url"
                value={tiktok}
                onChange={(e) => setTiktok(e.target.value)}
                placeholder="https://tiktok.com/@..."
                error={fieldErrors.tiktok}
              />
              <Input
                label="Google Review URL"
                type="url"
                value={googleReviewUrl}
                onChange={(e) => setGoogleReviewUrl(e.target.value)}
                placeholder="https://g.page/r/..."
                error={fieldErrors.googleReviewUrl}
              />
            </div>
          </FormSection>

          <FormSection
            title="Images"
            description="Upload or link a shop logo and hero banner image."
          >
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <ImageUploadField
                label="Logo"
                value={logoUrl}
                onChange={setLogoUrl}
                error={fieldErrors.logoUrl}
                previewAlt="Logo preview"
                previewClassName="aspect-square w-24"
              />
              <ImageUploadField
                label="Hero image"
                value={heroImageUrl}
                onChange={setHeroImageUrl}
                error={fieldErrors.heroImageUrl}
                previewAlt="Hero preview"
                previewClassName="aspect-[12/7] w-40"
              />
            </div>
          </FormSection>

          <SaveBar
            dirty={socialDirty}
            isPending={saveMutation.isPending}
            onDiscard={resetSocial}
            saveLabel="Save social & images"
          />
        </form>
      ) : null}

      {activeTab === "catalog" &&
      mode === "superadmin" &&
      templateHas(shop.templateType, "catalog") ? (
        <CatalogEditor shopId={shop._id} />
      ) : null}

      {activeTab === "trackit" && shop.templateType === "TRACKING" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const payload: UpdateShopInput = {
              trackitOrgSlug: trackitOrgSlug.trim().toLowerCase() || null,
            };
            if (trackitApiKey.trim()) {
              payload.trackitApiKey = trackitApiKey.trim();
            }
            saveMutation.mutate(payload, {
              onSuccess: () => setTrackitApiKey(""),
            });
          }}
          className="space-y-6"
        >
          <FormSection
            title="TrackIt Integration"
            description="Connect an organization from TrackIt to power live customer tracking on this shop's website."
            actions={
              <Badge variant={shop.trackitConfigured ? "success" : undefined}>
                {shop.trackitConfigured
                  ? `Connected (${shop.trackitApiKeyPrefix ?? "key set"}...)`
                  : "Not connected"}
              </Badge>
            }
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Input
                label="TrackIt Organization Slug"
                placeholder="e.g. speedy-garage"
                value={trackitOrgSlug}
                onChange={(e) => setTrackitOrgSlug(e.target.value)}
                error={fieldErrors.trackitOrgSlug}
              />
              <Input
                label="TrackIt API Key"
                type="password"
                placeholder={
                  shop.trackitApiKeyPrefix
                    ? "Leave blank to keep existing key"
                    : "Paste org API key (tk_live_...)"
                }
                value={trackitApiKey}
                onChange={(e) => setTrackitApiKey(e.target.value)}
                error={fieldErrors.trackitApiKey}
              />
            </div>

            {canEditProfile && shop.trackitConfigured ? (
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={saveMutation.isPending}
                  onClick={() => {
                    setTrackitOrgSlug("");
                    setTrackitApiKey("");
                    saveMutation.mutate({ trackitOrgSlug: null, trackitApiKey: null });
                  }}
                  className="min-h-11 rounded-xl px-4 py-2 text-sm"
                >
                  Disconnect
                </Button>
              </div>
            ) : null}
          </FormSection>

          <SaveBar
            dirty={trackitDirty}
            isPending={saveMutation.isPending}
            onDiscard={resetTrackit}
            saveLabel="Save TrackIt settings"
          />
        </form>
      ) : null}

      {activeTab === "management-saas" && templateHas(shop.templateType, "catalog") ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const payload: UpdateShopInput = {
              managementSaasSlug: managementSaasSlug.trim().toLowerCase() || null,
            };
            if (managementSaasApiKey.trim()) {
              payload.managementSaasApiKey = managementSaasApiKey.trim();
            }
            saveMutation.mutate(payload, {
              onSuccess: () => setManagementSaasApiKey(""),
            });
          }}
          className="space-y-6"
        >
          <FormSection
            title="Management SaaS Integration"
            description="Connect a business from Qveyra Management SaaS to sync its live menu, products, and services onto this shop's catalog."
            actions={
              <Badge variant={shop.managementSaasConfigured ? "success" : undefined}>
                {shop.managementSaasConfigured
                  ? `Connected (${shop.managementSaasApiKeyPrefix ?? "key set"}...)`
                  : "Not connected"}
              </Badge>
            }
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Input
                label="Management SaaS Business Slug"
                placeholder="e.g. himalayan-bistro"
                value={managementSaasSlug}
                onChange={(e) => setManagementSaasSlug(e.target.value)}
                error={fieldErrors.managementSaasSlug}
              />
              <Input
                label="Management SaaS API Key"
                type="password"
                placeholder={
                  shop.managementSaasApiKeyPrefix
                    ? "Leave blank to keep existing key"
                    : "Paste business API key (qm_live_...)"
                }
                value={managementSaasApiKey}
                onChange={(e) => setManagementSaasApiKey(e.target.value)}
                error={fieldErrors.managementSaasApiKey}
              />
            </div>

            {canEditProfile && shop.managementSaasConfigured ? (
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={saveMutation.isPending}
                  onClick={() => {
                    setManagementSaasSlug("");
                    setManagementSaasApiKey("");
                    saveMutation.mutate({
                      managementSaasSlug: null,
                      managementSaasApiKey: null,
                    });
                  }}
                  className="min-h-11 rounded-xl px-4 py-2 text-sm"
                >
                  Disconnect
                </Button>
              </div>
            ) : null}
          </FormSection>

          <SaveBar
            dirty={managementSaasDirty}
            isPending={saveMutation.isPending}
            onDiscard={resetManagementSaas}
            saveLabel="Save Management SaaS settings"
          />
        </form>
      ) : null}

      {activeTab === "qr" && mode === "superadmin" && shop.templateType === "MENU_QR" ? (
        <QrGenerator slug={shop.slug} shopName={shop.name.en} />
      ) : null}

      {activeTab === "danger" && mode === "superadmin" ? (
        <Card className="space-y-4 border-destructive/30 p-6">
          <h2 className="font-heading text-lg font-semibold text-destructive">Danger zone</h2>

          {shop.status === "SUSPENDED" ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
              <div>
                <p className="font-semibold text-foreground">Reactivate shop</p>
                <p className="text-sm text-muted-foreground">Restores the public site as Active.</p>
              </div>
              <Button
                variant="primary"
                disabled={!canEditProfile || saveMutation.isPending}
                onClick={() => setConfirmReactivate(true)}
                className="min-h-11 rounded-xl px-4 py-2 text-sm"
              >
                Reactivate shop
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
              <div>
                <p className="font-semibold text-foreground">Suspend shop</p>
                <p className="text-sm text-muted-foreground">
                  Hides the public site while preserving shop data.
                </p>
              </div>
              <Button
                variant="secondary"
                disabled={!canEditProfile || saveMutation.isPending}
                onClick={() => setConfirmSuspend(true)}
                className="min-h-11 rounded-xl px-4 py-2 text-sm"
              >
                Suspend shop
              </Button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
            <div>
              <p className="font-semibold text-destructive">Delete shop</p>
              <p className="text-sm text-destructive/80">
                Soft-deletes the shop and frees its slug.
              </p>
            </div>
            <Button
              variant="danger"
              disabled={!hasPermission("shops:delete") || deleteMutation.isPending}
              onClick={() => setConfirmDelete(true)}
              className="min-h-11 rounded-xl px-4 py-2 text-sm"
            >
              Delete shop
            </Button>
          </div>

          <ConfirmDialog
            open={confirmSuspend}
            onClose={() => setConfirmSuspend(false)}
            onConfirm={() => {
              setConfirmSuspend(false);
              saveMutation.mutate({ status: "SUSPENDED" });
            }}
            title="Suspend shop"
            description={`Suspend "${shop.name.en}"? Its public site will return 404 until reactivated.`}
            confirmLabel="Suspend"
            confirmVariant="primary"
          />

          <ConfirmDialog
            open={confirmReactivate}
            onClose={() => setConfirmReactivate(false)}
            onConfirm={() => {
              setConfirmReactivate(false);
              saveMutation.mutate({ status: "ACTIVE" });
            }}
            title="Reactivate shop"
            description={`Reactivate "${shop.name.en}"? Its public site will be live again.`}
            confirmLabel="Reactivate"
            confirmVariant="primary"
          />

          <ConfirmDialog
            open={confirmDelete}
            onClose={() => setConfirmDelete(false)}
            onConfirm={() => deleteMutation.mutate()}
            title="Delete shop"
            description={`Soft-delete "${shop.name.en}"? This hides the shop and frees its slug.`}
            confirmLabel="Delete"
            requireText={shop.slug}
            requireTextLabel={`Type "${shop.slug}" to confirm deletion`}
            isPending={deleteMutation.isPending}
          />
        </Card>
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingTab)}
        onClose={() => setPendingTab(null)}
        onConfirm={() => {
          const target = pendingTab;
          setPendingTab(null);
          discardCurrentTab();
          if (target) navigateToTab(target);
        }}
        title="Unsaved changes"
        description="You have unsaved changes on this tab. Discard them and switch tabs?"
        confirmLabel="Discard changes"
        confirmVariant="danger"
      />

      <ConfirmDialog
        open={pendingBack}
        onClose={() => setPendingBack(false)}
        onConfirm={() => {
          setPendingBack(false);
          discardCurrentTab();
          setSectionsDirty(false);
          requestAnimationFrame(() => window.history.go(-2));
        }}
        title="Unsaved changes"
        description="You have unsaved changes on this tab. Discard them and go back?"
        confirmLabel="Discard changes"
        confirmVariant="danger"
      />
    </div>
  );
}
