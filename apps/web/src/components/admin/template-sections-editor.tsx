"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Car,
  ChevronDown,
  ChevronRight,
  Coffee,
  Gauge,
  ShieldCheck,
  ShoppingBag,
  SprayCan,
  Utensils,
  Wheat,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type {
  HowTrackingStep,
  HowTrackingWorksSection,
  OurStorySection,
  WhatWeDoExample,
  WhatWeDoSection,
} from "@chowk/shared";
import type { ShopRecord, UpdateShopInput } from "../../lib/admin-types";
import { Card } from "../ui/card";
import { LocalizedField } from "../ui/localized-field";
import { SaveBar } from "../ui/save-bar";
import { Switch } from "../ui/switch";
import { ImageUploadField } from "./image-upload-field";

const ICON_OPTIONS: Array<{ id: string; label: string; icon: LucideIcon }> = [
  { id: "wrench", label: "Wrench", icon: Wrench },
  { id: "gauge", label: "Gauge", icon: Gauge },
  { id: "shield-check", label: "Shield", icon: ShieldCheck },
  { id: "car", label: "Car", icon: Car },
  { id: "wheat", label: "Wheat", icon: Wheat },
  { id: "coffee", label: "Coffee", icon: Coffee },
  { id: "spray-can", label: "Spray", icon: SprayCan },
  { id: "utensils", label: "Utensils", icon: Utensils },
  { id: "shopping-bag", label: "Bag", icon: ShoppingBag },
];

function padExamples(existing: WhatWeDoExample[] | undefined): WhatWeDoExample[] {
  return [0, 1, 2].map((idx) => {
    const item = existing?.[idx];
    return {
      visible: item?.visible ?? false,
      icon: item?.icon ?? "wrench",
      imageUrl: item?.imageUrl ?? "",
      title: { en: item?.title?.en ?? "", ne: item?.title?.ne ?? "" },
      subtitle: { en: item?.subtitle?.en ?? "", ne: item?.subtitle?.ne ?? "" },
      categoryId: item?.categoryId ?? null,
      sortOrder: idx,
    };
  });
}

function padSteps(existing: HowTrackingStep[] | undefined): HowTrackingStep[] {
  return [0, 1, 2].map((idx) => {
    const step = existing?.[idx];
    return {
      visible: step?.visible ?? true,
      title: { en: step?.title?.en ?? "", ne: step?.title?.ne ?? "" },
      subtitle: { en: step?.subtitle?.en ?? "", ne: step?.subtitle?.ne ?? "" },
      sortOrder: idx,
    };
  });
}

function i18nVal(en: string, ne: string): Record<string, string> | undefined {
  const e = en.trim();
  const n = ne.trim();
  if (!e && !n) return undefined;
  return { en: e, ne: n };
}

function prefillBody(
  sectionBody: Record<string, string> | undefined,
  legacyBody: Record<string, string> | undefined,
  lang: "en" | "ne",
): string {
  const secVal = sectionBody?.[lang];
  if (secVal !== undefined && secVal.trim() !== "") return secVal;
  if (sectionBody === undefined || secVal === undefined) {
    return legacyBody?.[lang] ?? "";
  }
  return secVal;
}

export function TemplateSectionsEditor({
  shop,
  enableNepali = true,
  canEdit,
  isSaving,
  onSave,
  onDirtyChange,
}: {
  shop: ShopRecord;
  enableNepali?: boolean;
  canEdit: boolean;
  isSaving: boolean;
  onSave: (patch: UpdateShopInput) => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const isTracking = shop.templateType === "TRACKING";

  // Collapsible section cards
  const [whatCardOpen, setWhatCardOpen] = useState(true);
  const [storyCardOpen, setStoryCardOpen] = useState(true);
  const [howCardOpen, setHowCardOpen] = useState(true);

  // Collapsed examples / steps by default
  const [expandedExample, setExpandedExample] = useState<number | null>(null);
  const [expandedStep, setExpandedStep] = useState<number | null>(null);

  // How tracking works
  const [howVisible, setHowVisible] = useState(shop.howTrackingWorksSection?.visible ?? true);
  const [howHeadingEn, setHowHeadingEn] = useState(shop.howTrackingWorksSection?.heading?.en ?? "");
  const [howHeadingNe, setHowHeadingNe] = useState(shop.howTrackingWorksSection?.heading?.ne ?? "");
  const [howSteps, setHowSteps] = useState<HowTrackingStep[]>(() =>
    padSteps(shop.howTrackingWorksSection?.steps),
  );

  // What we do
  const [whatVisible, setWhatVisible] = useState(shop.whatWeDoSection?.visible ?? true);
  const [whatHeadingEn, setWhatHeadingEn] = useState(shop.whatWeDoSection?.heading?.en ?? "");
  const [whatHeadingNe, setWhatHeadingNe] = useState(shop.whatWeDoSection?.heading?.ne ?? "");
  const [whatBodyEn, setWhatBodyEn] = useState(() =>
    prefillBody(shop.whatWeDoSection?.body, shop.whatWeDo, "en"),
  );
  const [whatBodyNe, setWhatBodyNe] = useState(() =>
    prefillBody(shop.whatWeDoSection?.body, shop.whatWeDo, "ne"),
  );
  const [examples, setExamples] = useState<WhatWeDoExample[]>(() =>
    padExamples(shop.whatWeDoSection?.examples),
  );

  // Our story
  const [storyVisible, setStoryVisible] = useState(shop.ourStorySection?.visible ?? true);
  const [storyHeadingEn, setStoryHeadingEn] = useState(shop.ourStorySection?.heading?.en ?? "");
  const [storyHeadingNe, setStoryHeadingNe] = useState(shop.ourStorySection?.heading?.ne ?? "");
  const [storyBodyEn, setStoryBodyEn] = useState(() =>
    prefillBody(shop.ourStorySection?.body, shop.story, "en"),
  );
  const [storyBodyNe, setStoryBodyNe] = useState(() =>
    prefillBody(shop.ourStorySection?.body, shop.story, "ne"),
  );
  const [storyImageUrl, setStoryImageUrl] = useState(shop.ourStorySection?.imageUrl ?? "");
  const [storyBtnEn, setStoryBtnEn] = useState(shop.ourStorySection?.buttonLabel?.en ?? "");
  const [storyBtnNe, setStoryBtnNe] = useState(shop.ourStorySection?.buttonLabel?.ne ?? "");

  const resetFromShop = () => {
    setHowVisible(shop.howTrackingWorksSection?.visible ?? true);
    setHowHeadingEn(shop.howTrackingWorksSection?.heading?.en ?? "");
    setHowHeadingNe(shop.howTrackingWorksSection?.heading?.ne ?? "");
    setHowSteps(padSteps(shop.howTrackingWorksSection?.steps));

    setWhatVisible(shop.whatWeDoSection?.visible ?? true);
    setWhatHeadingEn(shop.whatWeDoSection?.heading?.en ?? "");
    setWhatHeadingNe(shop.whatWeDoSection?.heading?.ne ?? "");
    setWhatBodyEn(prefillBody(shop.whatWeDoSection?.body, shop.whatWeDo, "en"));
    setWhatBodyNe(prefillBody(shop.whatWeDoSection?.body, shop.whatWeDo, "ne"));
    setExamples(padExamples(shop.whatWeDoSection?.examples));

    setStoryVisible(shop.ourStorySection?.visible ?? true);
    setStoryHeadingEn(shop.ourStorySection?.heading?.en ?? "");
    setStoryHeadingNe(shop.ourStorySection?.heading?.ne ?? "");
    setStoryBodyEn(prefillBody(shop.ourStorySection?.body, shop.story, "en"));
    setStoryBodyNe(prefillBody(shop.ourStorySection?.body, shop.story, "ne"));
    setStoryImageUrl(shop.ourStorySection?.imageUrl ?? "");
    setStoryBtnEn(shop.ourStorySection?.buttonLabel?.en ?? "");
    setStoryBtnNe(shop.ourStorySection?.buttonLabel?.ne ?? "");
  };

  const initialSnapshot = useMemo(
    () =>
      JSON.stringify({
        howVisible: shop.howTrackingWorksSection?.visible ?? true,
        howHeadingEn: shop.howTrackingWorksSection?.heading?.en ?? "",
        howHeadingNe: shop.howTrackingWorksSection?.heading?.ne ?? "",
        howSteps: padSteps(shop.howTrackingWorksSection?.steps),
        whatVisible: shop.whatWeDoSection?.visible ?? true,
        whatHeadingEn: shop.whatWeDoSection?.heading?.en ?? "",
        whatHeadingNe: shop.whatWeDoSection?.heading?.ne ?? "",
        whatBodyEn: prefillBody(shop.whatWeDoSection?.body, shop.whatWeDo, "en"),
        whatBodyNe: prefillBody(shop.whatWeDoSection?.body, shop.whatWeDo, "ne"),
        examples: padExamples(shop.whatWeDoSection?.examples),
        storyVisible: shop.ourStorySection?.visible ?? true,
        storyHeadingEn: shop.ourStorySection?.heading?.en ?? "",
        storyHeadingNe: shop.ourStorySection?.heading?.ne ?? "",
        storyBodyEn: prefillBody(shop.ourStorySection?.body, shop.story, "en"),
        storyBodyNe: prefillBody(shop.ourStorySection?.body, shop.story, "ne"),
        storyImageUrl: shop.ourStorySection?.imageUrl ?? "",
        storyBtnEn: shop.ourStorySection?.buttonLabel?.en ?? "",
        storyBtnNe: shop.ourStorySection?.buttonLabel?.ne ?? "",
      }),
    [shop],
  );

  const currentSnapshot = JSON.stringify({
    howVisible,
    howHeadingEn,
    howHeadingNe,
    howSteps,
    whatVisible,
    whatHeadingEn,
    whatHeadingNe,
    whatBodyEn,
    whatBodyNe,
    examples,
    storyVisible,
    storyHeadingEn,
    storyHeadingNe,
    storyBodyEn,
    storyBodyNe,
    storyImageUrl,
    storyBtnEn,
    storyBtnNe,
  });

  const isDirty = canEdit && currentSnapshot !== initialSnapshot;

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    const whatWeDoSection: WhatWeDoSection = {
      visible: whatVisible,
      heading: i18nVal(whatHeadingEn, whatHeadingNe),
      body: { en: whatBodyEn.trim(), ne: whatBodyNe.trim() },
      examples: examples
        .filter((ex) => ex.title.en?.trim() || ex.title.ne?.trim())
        .map((ex, idx) => ({
          visible: ex.visible,
          icon: ex.icon || undefined,
          imageUrl: ex.imageUrl?.trim() || undefined,
          title: { en: ex.title.en?.trim() ?? "", ne: ex.title.ne?.trim() ?? "" },
          subtitle: { en: ex.subtitle.en?.trim() ?? "", ne: ex.subtitle.ne?.trim() ?? "" },
          categoryId: ex.categoryId ?? null,
          sortOrder: idx,
        })),
    };

    const ourStorySection: OurStorySection = {
      visible: storyVisible,
      heading: i18nVal(storyHeadingEn, storyHeadingNe),
      body: { en: storyBodyEn.trim(), ne: storyBodyNe.trim() },
      ...(storyImageUrl.trim() ? { imageUrl: storyImageUrl.trim() } : {}),
      buttonLabel: i18nVal(storyBtnEn, storyBtnNe),
    };

    const patch: UpdateShopInput = {
      whatWeDoSection,
      ourStorySection,
    };

    if (isTracking) {
      const howTrackingWorksSection: HowTrackingWorksSection = {
        visible: howVisible,
        heading: i18nVal(howHeadingEn, howHeadingNe),
        steps: howSteps
          .filter((s) => s.title.en?.trim() || s.title.ne?.trim())
          .map((s, idx) => ({
            visible: s.visible,
            title: { en: s.title.en?.trim() ?? "", ne: s.title.ne?.trim() ?? "" },
            subtitle: { en: s.subtitle.en?.trim() ?? "", ne: s.subtitle.ne?.trim() ?? "" },
            sortOrder: idx,
          })),
      };
      patch.howTrackingWorksSection = howTrackingWorksSection;
    }

    onSave(patch);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {isTracking ? (
        <Card className="space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setHowCardOpen((prev) => !prev)}
              aria-expanded={howCardOpen}
              className="flex min-h-11 items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {howCardOpen ? (
                <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              )}
              <div>
                <h2 className="font-heading text-lg font-semibold text-foreground">
                  How tracking works
                </h2>
                <p className="text-xs text-muted-foreground">
                  3 short steps shown below the tracking lookup hero.
                </p>
              </div>
            </button>
            <Switch checked={howVisible} onChange={setHowVisible} label="Visible" />
          </div>

          {howCardOpen ? (
            <div className="space-y-4 border-t border-border pt-4">
              <LocalizedField
                label="Section heading"
                enValue={howHeadingEn}
                neValue={howHeadingNe}
                onEnChange={setHowHeadingEn}
                onNeChange={setHowHeadingNe}
                enableNepali={enableNepali}
                placeholderEn="How tracking works"
                placeholderNe="ट्र्याकिङ कसरी काम गर्छ"
              />
              <div className="space-y-2">
                {howSteps.map((step, idx) => {
                  const open = expandedStep === idx;
                  return (
                    <div key={idx} className="rounded-xl border border-border bg-background">
                      <div className="flex items-center justify-between gap-2 px-4 py-2">
                        <button
                          type="button"
                          onClick={() => setExpandedStep(open ? null : idx)}
                          aria-expanded={open}
                          className="flex min-h-11 flex-1 items-center gap-2 text-left text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {open ? (
                            <ChevronDown
                              className="h-4 w-4 text-muted-foreground"
                              aria-hidden="true"
                            />
                          ) : (
                            <ChevronRight
                              className="h-4 w-4 text-muted-foreground"
                              aria-hidden="true"
                            />
                          )}
                          <span>
                            Step {idx + 1}
                            {step.title.en ? ` — ${step.title.en}` : ""}
                          </span>
                        </button>
                        <Switch
                          checked={step.visible}
                          onChange={(checked) =>
                            setHowSteps((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, visible: checked } : item,
                              ),
                            )
                          }
                          label="Show"
                        />
                      </div>
                      {open ? (
                        <div className="space-y-3 border-t border-border p-4">
                          <LocalizedField
                            label="Title"
                            enValue={step.title.en ?? ""}
                            neValue={step.title.ne ?? ""}
                            onEnChange={(val) =>
                              setHowSteps((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, title: { ...item.title, en: val } } : item,
                                ),
                              )
                            }
                            onNeChange={(val) =>
                              setHowSteps((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, title: { ...item.title, ne: val } } : item,
                                ),
                              )
                            }
                            enableNepali={enableNepali}
                          />
                          <LocalizedField
                            label="Description"
                            enValue={step.subtitle.en ?? ""}
                            neValue={step.subtitle.ne ?? ""}
                            onEnChange={(val) =>
                              setHowSteps((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, subtitle: { ...item.subtitle, en: val } }
                                    : item,
                                ),
                              )
                            }
                            onNeChange={(val) =>
                              setHowSteps((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, subtitle: { ...item.subtitle, ne: val } }
                                    : item,
                                ),
                              )
                            }
                            enableNepali={enableNepali}
                          />
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </Card>
      ) : null}

      {/* What we do */}
      <Card className="space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setWhatCardOpen((prev) => !prev)}
            aria-expanded={whatCardOpen}
            className="flex min-h-11 items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {whatCardOpen ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            )}
            <div>
              <h2 className="font-heading text-lg font-semibold text-foreground">What we do</h2>
              <p className="text-xs text-muted-foreground">
                Description and up to 3 highlighted service or product examples.
              </p>
            </div>
          </button>
          <Switch checked={whatVisible} onChange={setWhatVisible} label="Visible" />
        </div>

        {whatCardOpen ? (
          <div className="space-y-4 border-t border-border pt-4">
            <LocalizedField
              label="Section heading"
              enValue={whatHeadingEn}
              neValue={whatHeadingNe}
              onEnChange={setWhatHeadingEn}
              onNeChange={setWhatHeadingNe}
              enableNepali={enableNepali}
              placeholderEn="What we do"
              placeholderNe="हामी के गर्छौँ"
            />
            <LocalizedField
              label="Description"
              multiline
              enValue={whatBodyEn}
              neValue={whatBodyNe}
              onEnChange={setWhatBodyEn}
              onNeChange={setWhatBodyNe}
              enableNepali={enableNepali}
            />

            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">Featured examples (up to 3)</p>
              {examples.map((ex, idx) => {
                const open = expandedExample === idx;
                const IconComp = ICON_OPTIONS.find((opt) => opt.id === ex.icon)?.icon ?? Wrench;
                return (
                  <div key={idx} className="rounded-xl border border-border bg-background">
                    <div className="flex items-center justify-between gap-2 px-4 py-2">
                      <button
                        type="button"
                        onClick={() => setExpandedExample(open ? null : idx)}
                        aria-expanded={open}
                        className="flex min-h-11 flex-1 items-center gap-2.5 text-left text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {open ? (
                          <ChevronDown
                            className="h-4 w-4 text-muted-foreground"
                            aria-hidden="true"
                          />
                        ) : (
                          <ChevronRight
                            className="h-4 w-4 text-muted-foreground"
                            aria-hidden="true"
                          />
                        )}
                        <IconComp className="h-4 w-4 text-primary-text" aria-hidden="true" />
                        <span>
                          Example {idx + 1}
                          {ex.title.en ? ` — ${ex.title.en}` : ""}
                        </span>
                      </button>
                      <Switch
                        checked={ex.visible}
                        onChange={(checked) =>
                          setExamples((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, visible: checked } : item,
                            ),
                          )
                        }
                        label="Show"
                      />
                    </div>

                    {open ? (
                      <div className="space-y-4 border-t border-border p-4">
                        <div className="space-y-2">
                          <span className="block text-sm font-medium text-foreground">Icon</span>
                          <div className="flex flex-wrap gap-2">
                            {ICON_OPTIONS.map((opt) => {
                              const OptIcon = opt.icon;
                              const selected = (ex.icon ?? "wrench") === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  aria-pressed={selected}
                                  title={opt.label}
                                  onClick={() =>
                                    setExamples((prev) =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, icon: opt.id } : item,
                                      ),
                                    )
                                  }
                                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
                                    selected
                                      ? "border-primary bg-accent-surface text-primary-text"
                                      : "border-border bg-card text-foreground hover:bg-muted"
                                  }`}
                                >
                                  <OptIcon className="h-4 w-4" aria-hidden="true" />
                                  <span>{opt.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <LocalizedField
                          label="Title"
                          enValue={ex.title.en ?? ""}
                          neValue={ex.title.ne ?? ""}
                          onEnChange={(val) =>
                            setExamples((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, title: { ...item.title, en: val } } : item,
                              ),
                            )
                          }
                          onNeChange={(val) =>
                            setExamples((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, title: { ...item.title, ne: val } } : item,
                              ),
                            )
                          }
                          enableNepali={enableNepali}
                        />

                        <LocalizedField
                          label="Subtitle"
                          enValue={ex.subtitle.en ?? ""}
                          neValue={ex.subtitle.ne ?? ""}
                          onEnChange={(val) =>
                            setExamples((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, subtitle: { ...item.subtitle, en: val } }
                                  : item,
                              ),
                            )
                          }
                          onNeChange={(val) =>
                            setExamples((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, subtitle: { ...item.subtitle, ne: val } }
                                  : item,
                              ),
                            )
                          }
                          enableNepali={enableNepali}
                        />

                        <ImageUploadField
                          label="Example image (optional)"
                          value={ex.imageUrl ?? ""}
                          onChange={(nextUrl) =>
                            setExamples((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, imageUrl: nextUrl } : item,
                              ),
                            )
                          }
                          previewAlt={`Example ${idx + 1} preview`}
                          previewClassName="aspect-square w-20"
                        />
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </Card>

      {/* Our story */}
      <Card className="space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setStoryCardOpen((prev) => !prev)}
            aria-expanded={storyCardOpen}
            className="flex min-h-11 items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {storyCardOpen ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            )}
            <div>
              <h2 className="font-heading text-lg font-semibold text-foreground">Our story</h2>
              <p className="text-xs text-muted-foreground">
                Shop background story, optional photo, and primary call-to-action label.
              </p>
            </div>
          </button>
          <Switch checked={storyVisible} onChange={setStoryVisible} label="Visible" />
        </div>

        {storyCardOpen ? (
          <div className="space-y-4 border-t border-border pt-4">
            <LocalizedField
              label="Section heading"
              enValue={storyHeadingEn}
              neValue={storyHeadingNe}
              onEnChange={setStoryHeadingEn}
              onNeChange={setStoryHeadingNe}
              enableNepali={enableNepali}
              placeholderEn="Our story"
              placeholderNe="हाम्रो कथा"
            />
            <LocalizedField
              label="Story"
              multiline
              enValue={storyBodyEn}
              neValue={storyBodyNe}
              onEnChange={setStoryBodyEn}
              onNeChange={setStoryBodyNe}
              enableNepali={enableNepali}
            />
            <LocalizedField
              label="Button label"
              enValue={storyBtnEn}
              neValue={storyBtnNe}
              onEnChange={setStoryBtnEn}
              onNeChange={setStoryBtnNe}
              enableNepali={enableNepali}
              placeholderEn={
                isTracking
                  ? "Track my order"
                  : shop.templateType === "MENU_QR"
                    ? "View menu"
                    : "View items"
              }
            />
            <ImageUploadField
              label="Story photo (optional)"
              value={storyImageUrl}
              onChange={setStoryImageUrl}
              previewAlt="Our story preview"
              previewClassName="aspect-[4/3] w-40"
            />
          </div>
        ) : null}
      </Card>

      <SaveBar
        dirty={isDirty}
        isPending={isSaving}
        onDiscard={resetFromShop}
        saveLabel="Save sections"
      />
    </form>
  );
}
