"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Comments } from "@/components/ui/comments";
import { CreatePost } from "@/components/ui/create-post";
import { PostCard } from "@/components/ui/post-card";
import { useCurrentUser } from "@/hooks/use-current-user";
import { API_URL } from "@/lib/api";
import { ApiError, deletePost, getPost, likePost, sharePostLink, unlikePost, type Post } from "@/lib/posts-api";
import { postIdSchema } from "@/lib/post-form-schema";

export default function PostDetailPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { user: currentUser } = useCurrentUser();
  const canManagePosts = currentUser?.role === "ADMIN" || currentUser?.role === "MODERATOR";

  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [likeError, setLikeError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const parsed = postIdSchema.safeParse(id ?? "");
    if (!parsed.success) {
      setLoading(false);
      setNotFound(true);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setNotFound(false);
    setPost(null);

    getPost(parsed.data, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setPost(data);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true);
          return;
        }
        setError(
          err instanceof Error ? err.message : "Could not load this post.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [id, attempt]);

  async function handleLike() {
    if (!post) return;

    const wasLiked = post.likedByMe;
    setLikeError(null);
    setPost({
      ...post,
      likedByMe: !wasLiked,
      likeCount: post.likeCount + (wasLiked ? -1 : 1),
    });

    try {
      const result = wasLiked
        ? await unlikePost(post.id)
        : await likePost(post.id);

      setPost((current) =>
        current
          ? { ...current, likedByMe: result.liked, likeCount: result.likeCount }
          : current,
      );
    } catch (err: unknown) {
      setPost((current) =>
        current
          ? { ...current, likedByMe: wasLiked, likeCount: post.likeCount }
          : current,
      );
      setLikeError(
        err instanceof Error ? err.message : "Could not update like.",
      );
    }
  }

  async function handleDeletePost() {
    if (!post) return;
    if (!window.confirm("Delete this post? This cannot be undone.")) return;

    setActionError(null);
    try {
      await deletePost(post.id);
      router.push("/dashboard");
      router.refresh();
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : "Could not delete this post.",
      );
    }
  }

  const authorProfileId = post?.author.profile?.id;
  const commentUser = currentUser
    ? {
        id: currentUser.id,
        username: currentUser.username,
        role: currentUser.role,
        avatarUrl: currentUser.profile?.imageUrl
          ? `${API_URL}/avatar/${encodeURIComponent(currentUser.profile.imageUrl)}`
          : undefined,
      }
    : null;

  return (
    <div className="min-h-screen w-full bg-gray-950 text-white">
      <div className="sticky top-16 z-20 flex h-14 items-center gap-4 border-b border-gray-800 bg-gray-950 px-4">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="Back"
          className="flex h-9 w-9 items-center justify-center rounded-full text-white hover:bg-gray-800"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <h1 className="text-xl font-bold text-white">Post</h1>
        <div className="flex-1" />
      </div>

      <div className="p-4">
        {loading ? (
          <div className="h-64 rounded-xl bg-gray-900" />
        ) : notFound ? (
          <div className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-sm text-gray-400">This post doesn&apos;t exist.</p>
            <button
              type="button"
              onClick={() => router.push("/dashboard")}
              className="rounded-full bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700"
            >
              Back to feed
            </button>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-sm text-gray-400">{error}</p>
            <button
              type="button"
              onClick={() => setAttempt((value) => value + 1)}
              className="rounded-full bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700"
            >
              Retry
            </button>
          </div>
        ) : post ? (
          <div className="flex flex-col gap-3">
            {likeError && <p className="text-sm text-red-500">{likeError}</p>}
            {actionError && (
              <p className="text-sm text-red-500">{actionError}</p>
            )}
            <PostCard
              post={post}
              currentUserId={currentUser?.id}
              canDelete={canManagePosts}
              clampContent={false}
              onEdit={() => setEditing(true)}
              onDelete={() => void handleDeletePost()}
              onLike={() => void handleLike()}
              onComment={() =>
                document
                  .getElementById("comments")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
              onShare={() => sharePostLink(post.id)}
              onViewProfile={
                authorProfileId
                  ? () => router.push(`/profile/${authorProfileId}`)
                  : undefined
              }
            />

            <Comments
              postId={post.id}
              currentUser={commentUser}
              onCountChange={(count) =>
                setPost((current) =>
                  current ? { ...current, commentCount: count } : current,
                )
              }
            />
          </div>
        ) : null}
      </div>

      {editing && post && (
        <CreatePost
          post={post}
          onClose={() => setEditing(false)}
          onUpdated={(updated) => {
            setPost(updated);
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}
