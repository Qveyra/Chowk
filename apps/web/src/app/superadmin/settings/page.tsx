"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiErrorDetail, PlatformSettings } from "@chowk/shared";
import { FormSection } from "../../../components/ui/form-section";
import { PageHeader } from "../../../components/ui/page-header";
import { PageLoader } from "../../../components/ui/page-loader";
import { SaveBar } from "../../../components/ui/save-bar";
import { Switch } from "../../../components/ui/switch";
import { useToast } from "../../../components/ui/toast";
import { ApiClientError } from "../../../lib/api-client";
import { useAuth } from "../../../lib/auth-context";
import { friendlyErrorMessage } from "../../../lib/error-helpers";

export default function SuperadminSettingsPage() {
  const { authedFetch, hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const canUpdate = hasPermission("settings:update");

  const settingsQuery = useQuery({
    queryKey: ["superadmin", "settings"],
    enabled: hasPermission("settings:read"),
    queryFn: () => authedFetch<PlatformSettings>("settings"),
  });

  const server = settingsQuery.data?.data;
  const [draft, setDraft] = useState<PlatformSettings | null>(null);
  const [validationDetails, setValidationDetails] = useState<ApiErrorDetail[]>([]);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    if (server) setDraft(server);
  }, [server]);

  const patchMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      authedFetch<PlatformSettings>("settings", {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: (res) => {
      setDraft(res.data);
      setValidationDetails([]);
      setErrorBanner(null);
      queryClient.setQueryData(["superadmin", "settings"], res);
      showToast("Platform settings saved.", "success");
    },
    onError: (err) => {
      if (err instanceof ApiClientError && err.code === "COMMON_VALIDATION_FAILED") {
        setValidationDetails(err.details);
      } else {
        setValidationDetails([]);
      }
      setErrorBanner(friendlyErrorMessage(err));
    },
  });

  if (settingsQuery.isLoading || !draft) {
    return <PageLoader label="Loading settings..." fullScreen={false} />;
  }

  const dirty =
    canUpdate &&
    Boolean(server) &&
    (draft.selfRegistration.enabled !== server!.selfRegistration.enabled ||
      draft.phone.enabled !== server!.phone.enabled ||
      draft.phone.verificationRequired !== server!.phone.verificationRequired ||
      draft.sms.enabled !== server!.sms.enabled ||
      draft.ads.enabled !== server!.ads.enabled);

  const smsDisabled = !canUpdate || !draft.phone.enabled;
  const otpDisabled = !canUpdate || !draft.phone.enabled || !draft.sms.enabled;

  const handleDiscard = () => {
    if (server) setDraft(server);
    setValidationDetails([]);
    setErrorBanner(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!server) return;
    setValidationDetails([]);
    setErrorBanner(null);

    const changed: Record<string, unknown> = {};
    if (draft.selfRegistration.enabled !== server.selfRegistration.enabled) {
      changed.selfRegistration = { enabled: draft.selfRegistration.enabled };
    }
    const phonePatch: Record<string, boolean> = {};
    if (draft.phone.enabled !== server.phone.enabled) {
      phonePatch.enabled = draft.phone.enabled;
    }
    if (draft.phone.verificationRequired !== server.phone.verificationRequired) {
      phonePatch.verificationRequired = draft.phone.verificationRequired;
    }
    if (Object.keys(phonePatch).length > 0) {
      changed.phone = phonePatch;
    }
    if (draft.sms.enabled !== server.sms.enabled) {
      changed.sms = { enabled: draft.sms.enabled };
    }
    if (draft.ads.enabled !== server.ads.enabled) {
      changed.ads = { enabled: draft.ads.enabled };
    }

    if (Object.keys(changed).length === 0) {
      showToast("No changes to save.", "info");
      return;
    }

    patchMutation.mutate(changed);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader title="Platform Settings" />

      {errorBanner ? (
        <div
          role="alert"
          className="space-y-1 rounded-2xl border border-destructive/30 bg-card px-4 py-3 text-sm text-destructive"
        >
          <p className="font-semibold">{errorBanner}</p>
          {validationDetails.length > 0 ? (
            <ul className="list-disc pl-5">
              {validationDetails.map((d) => (
                <li key={`${d.field}-${d.message}`}>
                  <span className="font-medium">{d.field}:</span> {d.message}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-6">
        <FormSection
          title="Registration & sign-in"
          description="Control self-registration, phone numbers, and SMS verification."
        >
          <div className="divide-y divide-border">
            <div className="space-y-1 pb-4">
              <Switch
                checked={draft.selfRegistration.enabled}
                disabled={!canUpdate}
                onChange={(enabled) => setDraft({ ...draft, selfRegistration: { enabled } })}
                label="Allow self-registration (/register)"
              />
              <p className="text-xs text-muted-foreground">
                New accounts start as pending and require superadmin approval.
              </p>
            </div>

            <div className="space-y-1 py-4">
              <Switch
                checked={draft.phone.enabled}
                disabled={!canUpdate}
                onChange={(enabled) =>
                  setDraft({
                    ...draft,
                    phone: {
                      ...draft.phone,
                      enabled,
                      verificationRequired: enabled ? draft.phone.verificationRequired : false,
                    },
                    sms: { enabled: enabled ? draft.sms.enabled : false },
                  })
                }
                label="Enable phone numbers"
              />
              <p className="text-xs text-muted-foreground">
                Allows storing phone numbers and signing in with phone and password.
              </p>
            </div>

            <div className="space-y-1 py-4">
              <Switch
                checked={draft.sms.enabled}
                disabled={smsDisabled}
                onChange={(enabled) =>
                  setDraft({
                    ...draft,
                    sms: { enabled },
                    phone: {
                      ...draft.phone,
                      verificationRequired: enabled ? draft.phone.verificationRequired : false,
                    },
                  })
                }
                label="Enable SMS notifications"
              />
              <p className="text-xs text-muted-foreground">
                {!draft.phone.enabled
                  ? "Disabled: turn on phone numbers first."
                  : "Requires an SMS provider configured on the server."}
              </p>
            </div>

            <div className="space-y-1 pt-4">
              <Switch
                checked={draft.phone.verificationRequired}
                disabled={otpDisabled}
                onChange={(verificationRequired) =>
                  setDraft({
                    ...draft,
                    phone: { ...draft.phone, verificationRequired },
                  })
                }
                label="Require phone OTP verification"
              />
              <p className="text-xs text-muted-foreground">
                {!draft.phone.enabled || !draft.sms.enabled
                  ? "Disabled: requires both phone numbers and SMS notifications to be enabled."
                  : "Users must verify their phone number with a one-time code."}
              </p>
            </div>
          </div>
        </FormSection>

        <FormSection
          title="Features"
          description="Enable or disable platform-wide storefront features."
        >
          <div className="space-y-1">
            <Switch
              checked={draft.ads.enabled}
              disabled={!canUpdate}
              onChange={(enabled) => setDraft({ ...draft, ads: { enabled } })}
              label="Enable ads on public shop pages"
            />
            <p className="text-xs text-muted-foreground">
              When turned off, no ads are shown on any shop page. Individual ads keep their status.
            </p>
          </div>
        </FormSection>

        <SaveBar
          dirty={dirty}
          isPending={patchMutation.isPending}
          onDiscard={handleDiscard}
          saveLabel="Save settings"
        />
      </form>
    </div>
  );
}
