"use client";

import { useRef } from "react";
import { Loader2, Trash2, Upload } from "lucide-react";

import { TwoFactorSettings } from "@/components/two-factor-settings";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { getAvatarUrl, getInitials } from "@/lib/display-helpers";
import CountrySelect from "@/app/(community)/team/components/countrySelection";
import {
  LEVELS,
  PROFILE_IMAGE_RULES,
  PROFILE_LIMITS,
  PROFILE_LINKS,
  TAG_FIELDS,
  type Level,
} from "../_lib/profile-config";
import DangerZone from "./DangerZone";
import { Field, TagInput, TextField } from "./form-parts";
import { useProfileForm } from "./use-profile-form";

export default function SettingsPage() {
  const {
    form,
    savedName,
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
  } = useProfileForm();

  const fileInput = useRef<HTMLInputElement>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void save();
  }

  function handleFileChosen(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow selecting the same file again
    if (file) void uploadPhoto(file);
  }

  if (loading) {
    return (
      <main className="mx-auto w-full max-w-3xl space-y-4 px-4 py-10">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </main>
    );
  }

  const initials = getInitials(form.name, form.lastName);
  const avatarSrc = getAvatarUrl(form.imageUrl);
  const photoBusy = uploading || deletingPhoto;

  const statusMessage = hasErrors
    ? `Fix ${errorCount} ${errorCount === 1 ? "error" : "errors"} to save.`
    : dirty
      ? "You have unsaved changes."
      : "All changes saved.";

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <header className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">Profile settings</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This information appears on your public profile.
        </p>
      </header>

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {/* Identity */}
        <Card>
          <CardHeader>
            <CardTitle>Identity</CardTitle>
            <CardDescription>Your photo, username, name, and a one-line summary.</CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Avatar controls */}
            <div className="flex items-center gap-4">
              <Avatar className="size-20">
                <AvatarImage src={avatarSrc} alt="Your profile photo" />
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>

              <div className="space-y-2">
                <input
                  ref={fileInput}
                  type="file"
                  accept={PROFILE_IMAGE_RULES.accept}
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
                    {uploading ? <Loader2 className="animate-spin" /> : <Upload />}
                    {uploading ? "Uploading…" : "Replace photo"}
                  </Button>
                  {form.imageUrl && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={photoBusy}
                      onClick={() => void deletePhoto()}
                    >
                      {deletingPhoto ? <Loader2 className="animate-spin" /> : <Trash2 />}
                      {deletingPhoto ? "Deleting…" : "Delete photo"}
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  JPG, PNG, WebP, or GIF. {PROFILE_IMAGE_RULES.maxMb} MB maximum.
                </p>
              </div>
            </div>

            {/* Text fields */}
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                id="username"
                label="Username"
                autoComplete="username"
                placeholder="username"
                className="sm:col-span-2"
                value={form.username}
                onChange={(v) => set("username", v)}
                error={errors.username}
                required={true}
              />
              <TextField
                id="name"
                label="First name"
                autoComplete="given-name"
                value={form.name}
                onChange={(v) => set("name", v)}
                error={errors.name}
                required={true}
              />
              <TextField
                id="lastName"
                label="Last name"
                autoComplete="family-name"
                value={form.lastName}
                onChange={(v) => set("lastName", v)}
                error={errors.lastName}
              />
              <TextField
                id="email"
                label="Email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                className="sm:col-span-2"
                value={form.email}
                onChange={(v) => set("email", v)}
                error={errors.email}
              />
              <TextField
                id="headline"
                label="Headline"
                placeholder="Web pentester | CTF player"
                className="sm:col-span-2"
                value={form.headline}
                onChange={(v) => set("headline", v)}
                error={errors.headline}
              />

              <Field
                id="bio"
                label="Bio"
                className="sm:col-span-2 max-h-222"
                hint={`${form.bio.length} / ${PROFILE_LIMITS.bio}`}
                error={errors.bio}
              >
                <Textarea
                  id="bio"
                  rows={4}
                  maxLength={PROFILE_LIMITS.bio}
                  placeholder="What do you work on? What should people ask you about?"
                  aria-invalid={Boolean(errors.bio)}
                  value={form.bio}
                  onChange={(e) => set("bio", e.target.value)}
                />
              </Field>

              <div className="space-y-2 sm:col-span-2">
                <CountrySelect
                  country={form.country}
                  onChange={(code) => set("country", code)}
                />
                {errors.country && (
                  <p id="country-error" role="alert" className="text-xs text-destructive">
                    {errors.country}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Expertise */}
        <Card>
          <CardHeader>
            <CardTitle>Expertise</CardTitle>
            <CardDescription>Press Enter or comma to add a tag.</CardDescription>
          </CardHeader>

          <CardContent className="grid gap-5">
            <Field id="level" label="Level">
              <Select value={form.level} onValueChange={(v) => set("level", v as Level)}>
                <SelectTrigger id="level" className="w-full sm:w-64">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LEVELS.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {TAG_FIELDS.map(({ key, label, placeholder }) => (
              <Field key={key} id={key} label={label} error={errors[key]}>
                <TagInput
                  id={key}
                  value={form[key]}
                  invalid={Boolean(errors[key])}
                  onChange={(v) => set(key, v)}
                  placeholder={placeholder}
                />
              </Field>
            ))}
          </CardContent>
        </Card>

        {/* Links */}
        <Card>
          <CardHeader>
            <CardTitle>Links</CardTitle>
            <CardDescription>Where people can find you and your work. Leave blank to hide.</CardDescription>
          </CardHeader>

          <CardContent className="grid gap-4 sm:grid-cols-2">
            {PROFILE_LINKS.map(({ key, label, placeholder }) => (
              <TextField
                key={key}
                id={key}
                label={label}
                placeholder={placeholder}
                value={form[key]}
                onChange={(v) => set(key, v)}
                error={errors[key]}
              />
            ))}
          </CardContent>
        </Card>

        {/* Sticky save bar */}
        <div className="sticky bottom-3 z-10 flex items-center justify-between gap-3 rounded-lg border bg-background/95 p-3 shadow-lg">
          <p className={`text-sm ${hasErrors ? "text-destructive" : "text-muted-foreground"}`}>
            {statusMessage}
          </p>

          <div className="flex gap-2">
            <Button type="button" variant="ghost" disabled={!dirty || saving} onClick={discard}>
              Discard
            </Button>
            <Button type="submit" disabled={!dirty || saving || hasErrors}>
              {saving && <Loader2 className="animate-spin" />}
              Save changes
            </Button>
          </div>
        </div>
      </form>

      <div className="mt-6 space-y-6">
        <TwoFactorSettings />
        <DangerZone profileName={savedName} />
      </div>
    </main>
  );
}
