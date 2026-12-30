import { TRACKING_HOW_IT_WORKS } from "@chowk/shared";
import { localized } from "../../../lib/shop-helpers";
import { Container } from "../../ui/container";

export function HowTrackingWorksSection({ lang }: { lang: string }) {
  const heading = localized(TRACKING_HOW_IT_WORKS.heading, lang);
  return (
    <section className="border-b border-border bg-muted/40 py-6 sm:py-8">
      <Container>
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-foreground sm:text-2xl">{heading}</h2>
          <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-3">
            {TRACKING_HOW_IT_WORKS.steps.map((step, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4"
              >
                <span
                  aria-hidden="true"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-surface text-sm font-semibold text-primary-text"
                >
                  {idx + 1}
                </span>
                <div className="min-w-0 space-y-1">
                  <h3 className="text-base font-semibold leading-snug text-foreground">
                    {localized(step.title, lang)}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {localized(step.subtitle, lang)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
