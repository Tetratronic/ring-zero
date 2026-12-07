"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { CreatePost } from "@/components/ui/create-post";
import { PostCard } from "@/components/ui/post-card";
import { useCurrentUser } from "@/hooks/use-current-user";
import { deletePost, getPost, likePost, unlikePost, sharePostLink, type Post } from "@/lib/posts-api";
import { teamApi } from "../../_lib/team-api";
import type { TeamPostsPage, ViewerRole } from "../../_lib/types";

const PAGE_SIZE = 10;

type TeamPostsProps = {
  teamId: string;
  viewerRole: ViewerRole;
  refreshKey?: number;
};

export default function TeamPosts({ teamId, viewerRole, refreshKey = 0 }: TeamPostsProps) {
  const router = useRouter();
  const { user } = useCurrentUser();
  const [pageState, setPageState] = useState({ teamId, refreshKey, page: 1 });
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    data: TeamPostsPage | null;
    error: string | null;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [likeError, setLikeError] = useState<string | null>(null);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Reset to page 1 automatically whenever teamId or refreshKey changes.
  const page =
    pageState.teamId === teamId && pageState.refreshKey === refreshKey ? pageState.page : 1;
  const setPage = (updater: (current: number) => number) =>
    setPageState((prev) => ({
      teamId,
      refreshKey,
      page: updater(prev.teamId === teamId && prev.refreshKey === refreshKey ? prev.page : 1),
    }));

  const requestKey = `${teamId}:${page}:${reloadKey}:${refreshKey}`;
  const reload = () => setReloadKey((count) => count + 1);

  const canModerate = user?.role === "ADMIN" || user?.role === "MODERATOR";
  const canEdit = viewerRole === "admin";
  const canManage = canEdit || canModerate;

  useEffect(() => {
    const controller = new AbortController();

    teamApi
      .getTeamPosts(teamId, page, PAGE_SIZE, controller.signal)
      .then((json) => {
        if (controller.signal.aborted) return;
        setLikeError(null);

        // If the last post on this page was deleted, step back one page.
        if (json.items.length === 0 && page > 1) {
          setPageState({ teamId, refreshKey, page: page - 1 });
          return;
        }
        setResult({ key: requestKey, data: json, error: null });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || (err as Error)?.name === "AbortError") return;
        setResult({
          key: requestKey,
          data: null,
          error: err instanceof Error ? err.message : "Something went wrong",
        });
      });

    return () => controller.abort();
  }, [teamId, page, refreshKey, requestKey]);

  const loading = result?.key !== requestKey;
  const data = result?.data ?? null;
  const loadError = result?.key === requestKey ? result.error : null;

  const setPosts = (updater: (current: Post[]) => Post[]) =>
    setResult((prev) =>
      prev && prev.data
        ? { ...prev, data: { ...prev.data, items: updater(prev.data.items) } }
        : prev,
    );

  function handleDelete(postId: string) {
    if (!canManage) return;
    setPendingDelete(postId);
  }

  async function confirmDelete() {
    if (!canManage || !pendingDelete || deleting) return;
    setDeleting(true);
    setActionError(null);
    try {
      await deletePost(pendingDelete);
      setPendingDelete(null);
      reload();
    } catch (err) {
      setPendingDelete(null);
      setActionError(err instanceof Error ? err.message : "Could not delete post");
    } finally {
      setDeleting(false);
    }
  }

  async function handleEdit(postId: string) {
    if (!canEdit) return;
    setActionError(null);
    try {
      setEditingPost(await getPost(postId));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not load this post");
    }
  }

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

  if (loadError) return <p className="text-red-500">{loadError}</p>;
  if (!data && loading) return <p>Loading posts…</p>;
  if (!data || data.items.length === 0) {
    return (
      <p className="h-33 rounded-md border border-accent-foreground bg-muted/50 p-3">
        No posts in this team yet.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {(likeError || actionError) && (
        <p className="border-b border-gray-800 px-4 py-2 text-sm text-red-500">
          {likeError ?? actionError}
        </p>
      )}

      {data.items.map((post) => {
        const profileId = post.author.profile?.id;

        return (
          <div key={post.id} className={loading ? "opacity-60 transition-opacity" : ""}>
            <PostCard
              post={post}
              currentUserId={user?.id}
              canDelete={canManage}
              onLike={() => void handleLike(post)}
              onComment={() => router.push(`/dashboard/posts/${post.id}#comments`)}
              onOpen={() => router.push(`/dashboard/posts/${post.id}`)}
              onViewProfile={profileId ? () => router.push(`/profile/${profileId}`) : undefined}
              onShare={() => sharePostLink(post.id)}
              onEdit={canEdit ? () => void handleEdit(post.id) : undefined}
              onDelete={canManage ? () => handleDelete(post.id) : undefined}
            />
          </div>
        );
      })}

      <div className="flex items-center justify-between pt-2">
        <Button
          variant="ghost"
          size="sm"
          disabled={page <= 1 || loading}
          onClick={() => setPage((current) => current - 1)}
        >
          ← Previous
        </Button>
        <span className="text-sm text-muted-foreground">
          Page {data.page} of {data.totalPages}
        </span>
        <Button
          variant="ghost"
          size="sm"
          disabled={page >= data.totalPages || loading}
          onClick={() => setPage((current) => current + 1)}
        >
          Next →
        </Button>
      </div>

      {editingPost && (
        <CreatePost
          post={editingPost}
          onClose={() => setEditingPost(null)}
          onUpdated={() => {
            setEditingPost(null);
            reload();
          }}
        />
      )}

      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open && !deleting) setPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete post?</AlertDialogTitle>
            <AlertDialogDescription>
              Delete this post? This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleting}
              onClick={() => void confirmDelete()}
            >
              {deleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
