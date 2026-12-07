"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Globe, ImagePlus, LoaderCircle, X } from "lucide-react";
import { API_URL } from "@/lib/api";
import {
  POST_CONTENT_MAX,
  postCategoryIdSchema,
  postContentSchema,
  validatePostImage,
} from "@/lib/post-form-schema";
import { createPost, getCategories, updatePost, uploadPostImage, type Category, type Post } from "@/lib/posts-api";

export type CreatePostProps = {
  username?: string;
  avatarUrl?: string;
  teamId?: string; 
  post?: Post; // if given, we are editing this post
  onClose?: () => void;
  onCreated?: (id: string) => void;
  onUpdated?: (post: Post) => void;
};

// Order in which categories are shown in the dropdown
const CATEGORY_ORDER = ["ctf", "news", "learning", "general"];

export function CreatePost({ post, teamId, onClose, onCreated, onUpdated }: CreatePostProps) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const editing = Boolean(post);
  const teamContext = Boolean(teamId || post?.team);

  // Form data
  const [content, setContent] = useState(post?.content ?? "");
  const [categoryId, setCategoryId] = useState(post?.categoryId ?? "");
  const [imageUrl, setImageUrl] = useState<string | null>(post?.imageUrl ?? null);

  // Categories
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoryError, setCategoryError] = useState("");

  // Status
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const canSubmit =
    postContentSchema.safeParse(content).success &&
    (teamContext || postCategoryIdSchema.safeParse(categoryId).success) &&
    !submitting &&
    !uploading;

  // Close the popup (use the parent's function if there is one, otherwise go back)
  function close() {
    if (onClose) onClose();
    else router.back();
  }

  // Load the categories from the API
  function loadCategories() {
    setCategoriesLoading(true);
    setCategoryError("");

    getCategories()
      .then((data) => {
        if (teamContext) {
          const teamCategory = data.find((c) => c.slug === "team");
          if (!teamCategory) {
            setCategoryError("Team category is missing. Run the database seed.");
            setCategoryId("");
            return;
          }
          setCategoryId(teamCategory.id);
          setCategories([]);
          return;
        }
        const list = data
          .filter((c) => c.slug !== "team")
          .sort((a, b) => {
            const rank = (slug: string) => {
              const i = CATEGORY_ORDER.indexOf(slug);
              return i === -1 ? CATEGORY_ORDER.length : i;
            };
            return rank(a.slug) - rank(b.slug);
          });
        setCategories(list);
      })
      .catch(() => setCategoryError("Could not load categories."))
      .finally(() => setCategoriesLoading(false));
  }

  useEffect(() => {
    loadCategories();
  }, []);

  // Lock page scroll while the popup is open, and close it with the Escape key
  useEffect(() => {
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose, router]);

  // Upload the chosen image and keep its url
  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const imageError = validatePostImage(file);
    if (imageError) {
      setError(imageError);
      return;
    }

    setUploading(true);
    setError("");
    try {
      const result = await uploadPostImage(file);
      setImageUrl(result.imageUrl);
    } catch {
      setError("Could not upload image.");
    }
    setUploading(false);
  }

  // Create the post, or save changes if we are editing
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;

    const contentResult = postContentSchema.safeParse(content);
    if (!contentResult.success) {
      setError(contentResult.error.issues[0]?.message ?? "Write something before posting.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      if (post) {
        const updated = await updatePost(post.id, {
          content: contentResult.data,
          imageUrl,
          ...(teamContext ? {} : { categoryId }),
        });
        onUpdated?.(updated);
      } else {
        const created = await createPost({
          content: contentResult.data,
          imageUrl: imageUrl ?? undefined,
          ...(teamContext ? { teamId } : { categoryId }),
        });
        if (onCreated) onCreated(created.id);
        else router.push(`/dashboard/posts/${created.id}`);
      }
    } catch {
      setError(editing ? "Could not save your changes." : "Could not publish your post.");
    }
    setSubmitting(false);
  }

  return (
    // Dark background: clicking it closes the popup
    <div
      onClick={close}
      className="fixed top-0 left-0 z-50 flex h-full w-full items-start justify-center overflow-y-auto bg-black/70 p-4 pt-20"
    >
      {/* The popup itself: clicking inside must not close it */}
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-xl bg-gray-900 p-4 text-white"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <button type="button" onClick={close} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-gray-800">
            <X className="h-5 w-5" />
          </button>
          <span className="text-base font-bold text-red-500">{editing ? "Edit post" : "Create post "}</span>
        </div>

        <div className="mt-3 flex gap-3">
          <div className="min-w-0 flex-1">
            {/* Text of the post */}
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="What's happening?"
              maxLength={POST_CONTENT_MAX}
              disabled={submitting}
              className="mt-2 min-h-32 w-full resize-none bg-transparent text-xl outline-none placeholder:text-gray-500"
            />

            {/* Image preview with a remove button */}
            {imageUrl && (
              <div className="relative mt-2 w-fit">
                <img
                  src={`${API_URL}${imageUrl}`}
                  alt="Selected upload"
                  className="max-h-80 rounded-xl border border-gray-800 object-cover"
                />
                <button
                  type="button"
                  onClick={() => setImageUrl(null)}
                  className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Category dropdown (locked to "Team" for team posts) */}
            {teamContext ? (
              <div className="mt-3 flex items-center gap-2 rounded-full border border-red-500 bg-gray-800 px-4 py-1 text-sm font-bold text-red-500">
                <Globe className="h-4 w-4" />
                Team
              </div>
            ) : (
              <div className="relative mt-3 flex items-center">
                <Globe className="pointer-events-none absolute left-3 h-4 w-4 text-red-500" />
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  disabled={categoriesLoading || submitting || categories.length === 0}
                  className="rounded-full border border-red-500 bg-gray-800 py-1 pl-9 pr-8 text-sm font-bold text-red-500 outline-none disabled:text-gray-500"
                >
                  <option value="" disabled>
                    {categoriesLoading ? "Loading..." : "Category"}
                  </option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 h-4 w-4 text-red-500" />
              </div>
            )}

            {categoryError && (
              <p className="mt-2 text-xs text-red-500">
                {categoryError}{" "}
                <button type="button" onClick={loadCategories} className="underline">
                  Retry
                </button>
              </p>
            )}
          </div>
        </div>

        {error && <p className="mt-3 text-sm text-red-500">{error}</p>}

        {/* Bottom bar: image button and submit button */}
        <div className="mt-3 flex items-center justify-between border-t border-gray-800 pt-3">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={uploading || submitting}
              className="flex h-9 w-9 items-center justify-center rounded-full text-red-500 hover:bg-gray-800 disabled:text-gray-500"
            >
              {uploading ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
            </button>

            {/* Hidden file input, opened by the image button */}
            <input
              ref={fileInput}
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              onChange={handleFile}
              className="hidden"
            />
          </div>

          <button
            type="submit"
            disabled={!canSubmit}
            className={
              "flex items-center gap-2 rounded-full px-4 py-2 text-base font-bold " +
              (canSubmit ? "bg-red-600 text-white hover:bg-red-700" : "cursor-not-allowed bg-gray-700 text-gray-400")
            }
          >
            {submitting && <LoaderCircle className="h-4 w-4 animate-spin" />}
            {submitting ? (editing ? "Saving..." : "Posting...") : editing ? "Save" : "Post"}
          </button>
        </div>
      </form>
    </div>
  );
}
