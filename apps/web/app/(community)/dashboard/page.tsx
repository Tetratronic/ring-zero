"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CategoryTabs, type FeedCategory } from "@/components/posts/category-tabs";
import { CreatePost } from "@/components/ui/create-post";
import { PostCard } from "@/components/ui/post-card";
import { useCurrentUser } from "@/hooks/use-current-user";
import { deletePost, getFeed, likePost, unlikePost, sharePostLink, type Post } from "@/lib/posts-api";
import { FeedResponse } from "@/lib/posts-api";
import { SearchPagination } from "@/components/search/search-pagination";

export default function DashboardPage() {
  const router = useRouter();
  const { user: currentUser } = useCurrentUser();
  const canManagePosts = currentUser?.role === "ADMIN" || currentUser?.role === "MODERATOR";
  const [category, setCategory] = useState<FeedCategory>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [likeError, setLikeError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [page, setPage] = useState(1);
  const [pageInfo, setPageInfo] = useState<Pick<FeedResponse, "total" | "totalPages" | "hasMore"> | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setLikeError(null);
    setPosts([]);

    getFeed({ page, category, signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted)
          return;
        setPosts(response.data);
        setPageInfo(response);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted)
          return;
        setError(err instanceof Error ? err.message : "Could not load posts.");
      })
      .finally(() => {
        if (!controller.signal.aborted)
          setLoading(false);
      });

    return () => controller.abort();
  }, [category, page, attempt]);

  async function handleLike(post: Post) {
    const wasLiked = post.likedByMe;
    setLikeError(null);
    setPosts((current) =>
      current.map((item) =>
        item.id === post.id
          ? {
              ...item,
              likedByMe: !wasLiked,
              likeCount: item.likeCount + (wasLiked ? -1 : 1),
            }
          : item,
      ),
    );

    try {
      const result = wasLiked
        ? await unlikePost(post.id)
        : await likePost(post.id);

      setPosts((current) =>
        current.map((item) =>
          item.id === post.id
            ? { ...item, likedByMe: result.liked, likeCount: result.likeCount }
            : item,
        ),
      );
    } catch (err: unknown) {
      setPosts((current) =>
        current.map((item) =>
          item.id === post.id
            ? { ...item, likedByMe: wasLiked, likeCount: post.likeCount }
            : item,
        ),
      );
      setLikeError(
        err instanceof Error ? err.message : "Could not update like.",
      );
    }
  }

  async function handleDelete(post: Post) {
    if (!window.confirm("Delete this post? This cannot be undone."))
      return;

    setActionError(null);
    try {
      await deletePost(post.id);
      setPosts((current) => current.filter((item) => item.id !== post.id));
      setPageInfo((info) =>
        info
          ? { ...info, total: Math.max(0, info.total - 1) }
          : info
      );
      if (posts.length === 1 && page > 1) {
        setPage(page - 1);
      }
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : "Could not delete this post.",
      );
    }
  }

  function changePage(next: number) {
    setPage(next)
    window.scrollTo({ top: 0, behavior: "smooth"})
  }

  return (
    <div className="min-h-screen w-full bg-gray-950 text-white">
      <CategoryTabs value={category} onChange={(next) => { setCategory(next); setPage(1) }} />

      <div
        className="flex items-center justify-between border-b border-gray-800 px-4 py-3"
      >
        <h1 className="text-base font-bold text-white">Latest posts</h1>
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="flex items-center gap-2 rounded-full bg-red-600 px-4 py-2 text-base font-bold text-white hover:bg-red-700"
        >
          Create post
        </button>
      </div>

      {(likeError || actionError) && (
        <p className="border-b border-gray-800 px-4 py-2 text-sm text-red-500">
          {likeError ?? actionError}
        </p>
      )}

      {loading ? (
        <div className="flex flex-col gap-3 p-4">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-44 rounded-xl bg-gray-900" />
          ))}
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
      ) : posts.length === 0 ? (
        <p className="p-10 text-center text-sm text-gray-400">No posts yet.</p>
      ) : (
        <div className="flex flex-col gap-3 p-4">
          {posts.map((post) => {
            const profileId = post.author.profile?.id;

            return (
              <PostCard
                key={post.id}
                post={post}
                currentUserId={currentUser?.id}
                canDelete={canManagePosts}
                onLike={() => void handleLike(post)}
                onComment={() =>
                  router.push(`/dashboard/posts/${post.id}`)
                }
                onOpen={() => router.push(`/dashboard/posts/${post.id}`)}
                onViewProfile={
                  profileId
                    ? () => router.push(`/profile/${profileId}`)
                    : undefined
                }
                onShare={() => sharePostLink(post.id)}
                onEdit={() => setEditingPost(post)}
                onDelete={() => void handleDelete(post)}
              />
            );
          })}
          {pageInfo && (
            <SearchPagination
              result={{
                ...pageInfo,
                data: posts,
                page,
                limit: 10,
                nextPage: pageInfo.hasMore ? page + 1 : null,
              }}
              onPage={changePage}
            />
          )}
        </div>
      )}

      {composerOpen && (
        <CreatePost
          onClose={() => setComposerOpen(false)}
          onCreated={() => {
            setComposerOpen(false);
            setCategory(null);
            setPage(1);
            setAttempt((value) => value + 1);
          }}
        />
      )}

      {editingPost && (
        <CreatePost
          post={editingPost}
          onClose={() => setEditingPost(null)}
          onUpdated={(updated) => {
            setPosts((current) =>
              current.map((item) => (item.id === updated.id ? updated : item)),
            );
            setEditingPost(null);
          }}
        />
      )}
    </div>
  );
}
