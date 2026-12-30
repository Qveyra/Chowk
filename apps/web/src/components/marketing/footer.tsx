import Link from "next/link";
import { CONTACT } from "../../content/contact";
import { SITE } from "../../content/site";
import { Logo } from "./logo";

export function Footer() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex max-w-[1200px] flex-col justify-between gap-6 px-6 py-10 md:flex-row md:items-center md:px-8">
        <div>
          <Link href="/" className="inline-flex min-h-11 items-center">
            <Logo size="sm" />
          </Link>
          <p className="mt-1.5 text-sm text-muted-foreground">{SITE.brand.tagline}</p>
        </div>

        <div className="text-sm text-muted-foreground md:text-right">
          <p>
            {CONTACT.WHATSAPP} &nbsp;·&nbsp; {CONTACT.EMAIL}
          </p>
          <p className="mt-1.5">
            {CONTACT.LOCATION} &nbsp;·&nbsp; {SITE.brand.copyright}
          </p>
          <p className="mt-1.5">
            <Link
              href="/login"
              className="inline-flex min-h-11 min-w-11 items-center justify-center underline underline-offset-4 hover:text-foreground md:justify-end"
            >
              Login
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
