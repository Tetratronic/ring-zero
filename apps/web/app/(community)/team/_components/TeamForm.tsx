"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Trash2, Upload } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { getAvatarUrl, getShortInitials } from "@/lib/display-helpers";
import SpecializationMultiSelect from "../components/checkboxChoices";
import CountrySelect from "../components/countrySelection";
import SelectOption from "../components/selectOptions";
import {
  buildTeamPayload,
  slugify,
  TEAM_FORM_LIMITS,
  TEAM_IMAGE_RULES,
  TEAM_LINK_FIELDS,
  validateTeamForm,
  type TeamFormErrors,
  type TeamFormValues,
  type TeamTextField,
} from "../_lib/team-form";

type ImageStatus = "idle" | "uploading" | "done" | "error";

function Field({
  label,
  htmlFor,
  required,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>
        {label}
        {required && <span className="text-destructive"> *</span>}
      </Label>
      {children}
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : (
        hint && <p className="text-sm text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

type TeamFormProps = {
  title: string;
  description?: string;
  submitLabel: string;
  initialValues: TeamFormValues;
  slugHint?: string;
  onSubmit: (
    payload: ReturnType<typeof buildTeamPayload>,
    pendingImageFile: File | null,
  ) => Promise<void>;
  onUploadImage?: (file: File) => Promise<string>;
  onDeleteImage?: () => Promise<void>;
  onCancel?: () => void;
};

/** Shared form used by both `/team/create` and `/team/[teamId]/settings`. */
export default function TeamForm({
  title,
  description,
  submitLabel,
  initialValues,
  slugHint = "Used in the team URL.",
  onSubmit,
  onUploadImage,
  onDeleteImage,
  onCancel,
}: TeamFormProps) {
  const [values, setValues] = useState<TeamFormValues>(initialValues);
  const [errors, setErrors] = useState<TeamFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [imageStatus, setImageStatus] = useState<ImageStatus>("idle");
  const [deletingImage, setDeletingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    };
  }, [pendingPreviewUrl]);

  // Stop auto-updating the slug once an existing slug exists or the user edits it.
  const [slugEdited, setSlugEdited] = useState(Boolean(initialValues.slug));

  function setField<K extends keyof TeamFormValues>(field: K, value: TeamFormValues[K]) {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  function bindText(field: TeamTextField) {
    return {
      id: field,
      value: values[field],
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setField(field, e.target.value),
      "aria-invalid": Boolean(errors[field]),
    };
  }

  function handleNameChange(value: string) {
    setField("name", value);
    if (!slugEdited) setField("slug", slugify(value));
  }

  function handleSlugChange(value: string) {
    setSlugEdited(true);
    setField("slug", value.toLowerCase());
  }

  async function uploadImage(file: File) {
    setImageError(null);
    if (!TEAM_IMAGE_RULES.allowedTypes.includes(file.type)) {
      setImageStatus("error");
      setImageError("Use a JPG, PNG, WebP, or GIF image.");
      return;
    }
    if (file.size > TEAM_IMAGE_RULES.maxBytes) {
      setImageStatus("error");
      setImageError(`Image must be ${TEAM_IMAGE_RULES.maxMb} MB or smaller`);
      return;
    }

    if (!onUploadImage) {
      setPendingImageFile(file);
      setPendingPreviewUrl(URL.createObjectURL(file));
      setImageStatus("done");
      return;
    }

    setImageStatus("uploading");
    try {
      const imageUrl = await onUploadImage(file);
      setField("imageUrl", imageUrl);
      setImageStatus("done");
    } catch (err) {
      setImageStatus("error");
      setImageError(err instanceof Error ? err.message : "Upload failed, please try again");
    }
  }

  function handleFileChosen(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) void uploadImage(file);
  }

  async function handleDeleteImage() {
    if ((!values.imageUrl && !pendingImageFile) || deletingImage) return;
    setImageError(null);

    if (!onUploadImage) {
      setPendingImageFile(null);
      setPendingPreviewUrl(null);
      setField("imageUrl", "");
      setImageStatus("idle");
      return;
    }

    setDeletingImage(true);
    try {
      if (onDeleteImage) await onDeleteImage();
      setField("imageUrl", "");
      setImageStatus("idle");
    } catch (err) {
      setImageError(err instanceof Error ? err.message : "Could not delete the image.");
    } finally {
      setDeletingImage(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setServerError(null);

    const validationErrors = validateTeamForm(values);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      await onSubmit(buildTeamPayload(values), pendingImageFile);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const avatarSrc = pendingPreviewUrl ?? getAvatarUrl(values.imageUrl);
  const hasPhoto = Boolean(pendingPreviewUrl || values.imageUrl);
  const photoBusy = imageStatus === "uploading" || deletingImage;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>

      <form onSubmit={handleSubmit} noValidate>
        <CardContent className="space-y-6">
          {/* Basic info */}
          <Field label="Team name" htmlFor="name" required error={errors.name}>
            <Input
              id="name"
              value={values.name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="Team name"
              aria-invalid={Boolean(errors.name)}
            />
          </Field>

          <Field label="Slug" htmlFor="slug" required error={errors.slug} hint={slugHint}>
            <Input
              id="slug"
              value={values.slug}
              onChange={(e) => handleSlugChange(e.target.value)}
              placeholder="my-team"
              aria-invalid={Boolean(errors.slug)}
            />
          </Field>

          <Field label="Tagline" htmlFor="tagline" error={errors.tagline}>
            <Input {...bindText("tagline")} placeholder="A short one-line description" />
          </Field>

          <Field label="Bio" htmlFor="bio" required error={errors.bio}>
            <Textarea {...bindText("bio")} rows={5} placeholder="Tell people about your team" />
            <p className="text-right text-xs text-muted-foreground">
              {values.bio.length}/{TEAM_FORM_LIMITS.bioMax}
            </p>
          </Field>

          <Separator />

          {/* Team details */}
          <div className="space-y-2">
            <SpecializationMultiSelect
              value={values.category}
              onChange={(next) => setField("category", next)}
              required
              invalid={Boolean(errors.category)}
            />
            {errors.category && <p className="text-sm text-destructive">{errors.category}</p>}
          </div>

          <Field label="Requirements to join" htmlFor="requirement" error={errors.requirement}>
            <Textarea
              {...bindText("requirement")}
              rows={3}
              placeholder="What do you expect from new members?"
            />
          </Field>

          <div className="grid gap-6 sm:grid-cols-2">
            <Field label="Achievement" htmlFor="ranking" error={errors.ranking}>
              <Input {...bindText("ranking")} placeholder="e.g. 1st place at DEFCON CTF" />
            </Field>

            <div className="space-y-2">
              <CountrySelect
                country={values.country}
                onChange={(code) => setField("country", code)}
              />
              {errors.country && <p className="text-sm text-destructive">{errors.country}</p>}
            </div>
          </div>

          <SelectOption status={values.status} onChange={(open) => setField("status", open)} />

          <Separator />

          {/* Links */}
          <div className="grid gap-6 sm:grid-cols-2">
            {TEAM_LINK_FIELDS.map((link) => (
              <Field key={link.name} label={link.label} htmlFor={link.name} error={errors[link.name]}>
                <Input {...bindText(link.name)} type="url" placeholder={link.placeholder} />
              </Field>
            ))}
          </div>

          <Separator />

          {/* Team photo */}
          <div className="space-y-3">
            <Label>Team photo</Label>
            <div className="flex items-center gap-4">
              <Avatar className="size-20">
                {avatarSrc && (
                  <AvatarImage
                    key={avatarSrc}
                    src={avatarSrc}
                    alt={values.name ? `${values.name} photo` : "Team photo"}
                  />
                )}
                <AvatarFallback>{getShortInitials(values.name, "TM")}</AvatarFallback>
              </Avatar>

              <div className="space-y-2">
                <input
                  ref={fileInput}
                  type="file"
                  accept={TEAM_IMAGE_RULES.accept}
                  className="hidden"
                  onChange={handleFileChosen}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={photoBusy}
                    onClick={() => fileInput.current?.click()}
                  >
                    {imageStatus === "uploading" ? <Loader2 className="animate-spin" /> : <Upload />}
                    {imageStatus === "uploading"
                      ? "Uploading…"
                      : hasPhoto
                        ? "Replace photo"
                        : "Upload photo"}
                  </Button>
                  {hasPhoto && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={photoBusy}
                      onClick={() => void handleDeleteImage()}
                    >
                      {deletingImage ? <Loader2 className="animate-spin" /> : <Trash2 />}
                      {deletingImage ? "Deleting…" : "Delete photo"}
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  JPG, PNG, WebP, or GIF. {TEAM_IMAGE_RULES.maxMb} MB maximum.
                </p>
              </div>
            </div>

            {pendingImageFile && !onUploadImage && (
              <p className="text-sm text-green-600">Photo selected. It will upload when you submit.</p>
            )}
            {imageError && <p className="text-sm text-destructive">{imageError}</p>}
          </div>

          {serverError && (
            <Alert variant="destructive">
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          )}
        </CardContent>

        <CardFooter className="mt-6 flex justify-end gap-2">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button type="submit" disabled={isSubmitting || imageStatus === "uploading"}>
            {isSubmitting && <Loader2 className="mr-2 size-4 animate-spin" />}
            {submitLabel}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
