"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { useRealtime } from "@/components/realtime-provider";
import { apiFetch, extractApiMessage } from "@/lib/api-client";
import { withMutationToast } from "@/lib/mutation-notifications";
import {
  EMPTY_PROFILE_FORM,
  formToProfilePayload,
  PROFILE_ENDPOINTS,
  PROFILE_IMAGE_RULES,
  profileToForm,
  validateProfileForm,
  type ProfileForm,
} from "../_lib/profile-config";

/**
 * Manages all state and API calls for the profile settings page:
 * loading, editing, validation, saving, and avatar upload/delete.
 */
export function useProfileForm() {
  const { refreshUser } = useRealtime();
  const [form, setForm] = useState<ProfileForm>(EMPTY_PROFILE_FORM);
  const [initial, setInitial] = useState<ProfileForm>(EMPTY_PROFILE_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingPhoto, setDeletingPhoto] = useState(false);

  /* ---------- Derived values ---------- */
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const errors = useMemo(() => validateProfileForm(form), [form]);
  const errorCount = Object.keys(errors).length;
  const hasErrors = errorCount > 0;

  /* ---------- Editing helpers ---------- */
  function set<K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function discard() {
    setForm(initial);
  }

  /* ---------- Initial load ---------- */
  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const res = await apiFetch(PROFILE_ENDPOINTS.me, { signal: controller.signal });
        if (!res.ok) throw new Error();

        const loaded = profileToForm(await res.json());
        if (controller.signal.aborted) return;
        setForm(loaded);
        setInitial(loaded);
      } catch (err) {
        if (controller.signal.aborted || (err as Error)?.name === "AbortError") return;
        toast.error("Could not load your profile. Refresh to try again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, []);

  /* ---------- Save profile ---------- */
  async function save() {
    if (hasErrors) {
      toast.error("Fix the highlighted fields before saving.");
      return;
    }

    setSaving(true);
    try {
      const saved = await withMutationToast(
        (async () => {
          const res = await apiFetch(PROFILE_ENDPOINTS.me, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(formToProfilePayload(form)),
          });

          const body = await res.json().catch(() => null);
          if (!res.ok) {
            throw new Error(extractApiMessage(body, "Could not save your profile."));
          }
          return profileToForm(body ?? { ...form });
        })(),
        "Profile saved",
      );

      const next = { ...saved, imageUrl: form.imageUrl };
      setForm(next);
      setInitial(next);
      void refreshUser();
    } catch {
      // Error toast is already shown by withMutationToast.
    } finally {
      setSaving(false);
    }
  }

  /* ---------- Upload avatar ---------- */
  async function uploadPhoto(file: File) {
    if (!PROFILE_IMAGE_RULES.allowedTypes.includes(file.type)) {
      toast.error("Use a JPG, PNG, WebP, or GIF image.");
      return;
    }
    if (file.size > PROFILE_IMAGE_RULES.maxBytes) {
      toast.error(`The image must be ${PROFILE_IMAGE_RULES.maxMb} MB or smaller.`);
      return;
    }

    setUploading(true);
    try {
      const imageUrl = await withMutationToast(
        (async () => {
          const body = new FormData();
          body.append("image", file);

          const res = await apiFetch(PROFILE_ENDPOINTS.uploadAvatar, {
            method: "POST",
            body,
          });
          const json = await res.json().catch(() => null);
          if (!res.ok || !json?.imageUrl) {
            throw new Error(extractApiMessage(json, "Could not upload the photo."));
          }
          return String(json.imageUrl);
        })(),
        "Photo updated",
      );

      set("imageUrl", imageUrl);
      setInitial((current) => ({ ...current, imageUrl }));
      void refreshUser();
    } catch {
      // Error toast is already shown by withMutationToast.
    } finally {
      setUploading(false);
    }
  }

  /* ---------- Delete avatar ---------- */
  async function deletePhoto() {
    if (!form.imageUrl || deletingPhoto) return;

    setDeletingPhoto(true);
    try {
      await withMutationToast(
        (async () => {
          const res = await apiFetch(PROFILE_ENDPOINTS.deleteAvatar, { method: "DELETE" });
          if (!res.ok) {
            const body = await res.json().catch(() => null);
            throw new Error(extractApiMessage(body, "Could not delete the photo."));
          }
        })(),
        "Photo deleted",
      );

      set("imageUrl", "");
      setInitial((current) => ({ ...current, imageUrl: "" }));
      void refreshUser();
    } catch {
      // Error toast is already shown by withMutationToast.
    } finally {
      setDeletingPhoto(false);
    }
  }

  return {
    form,
    savedName: initial?.name || "",
    set,
    discard,
    errors,
    errorCount,
    hasErrors,
    dirty,
    loading,
    saving,
    uploading,
    deletingPhoto,
    save,
    uploadPhoto,
    deletePhoto,
  };
}
