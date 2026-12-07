import { toast } from "sonner";
import { withMutationToast } from "@/lib/mutation-notifications";
import { ApiError, apiFetch, extractApiMessage } from "@/lib/api-client";

export { ApiError };

export type AuthorProfile = { id?: string | null; name: string | null; lastName: string | null; imageUrl: string | null};

export type PostAuthor = { id: string; username: string; profile?: AuthorProfile | null };

export type Category = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Post = {
  id: string;
  content: string;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
  authorId: string;
  categoryId: string;
  author: PostAuthor;
  category: Category;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  team?: PostTeam | null;
};

export type CommentAuthor = {
  id: string;
  username: string;
  avatar: string | null;
};

export type Comment = {
  id: string;
  postId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  author: CommentAuthor;
};

export type FeedResponse = {
  data: Post[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
  nextPage: number | null;
};

export type CommentsResponse = Omit<FeedResponse, "data"> & {
  data: Comment[];
};

export type LikeResult = { liked: boolean; likeCount: number };
export type CreatedComment = Comment & { commentCount: number };
export type DeletedComment = { deleted: true; commentCount: number };
export type UploadedImage = { imageUrl: string; size: number };

export type CreatePostInput = {
  content: string;
  categoryId?: string;
  imageUrl?: string;
  teamId?: string;
};

export type UpdatePostInput = {
  content?: string;
  categoryId?: string;
  imageUrl?: string | null;
};

export type PostTeam = {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
};


async function toApiError(response: Response): Promise<ApiError> {
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
  }
  return new ApiError(extractApiMessage(body, `Request failed (${response.status})`), response.status);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await apiFetch(path, init);
  if (!response.ok)
    throw await toApiError(response);
  return response.json() as Promise<T>;
}

function json(method: "POST" | "PATCH", body: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export function getFeed(input: { page?: number; category?: string | null; signal?: AbortSignal } = {}) {
  const params = new URLSearchParams({ page: String(input.page ?? 1), limit: "10" });
  if (input.category)
    params.set("category", input.category);
  return request<FeedResponse>(`/feed?${params.toString()}`, { signal: input.signal });
}

export function getPost(id: string, signal?: AbortSignal): Promise<Post> {
  return request<Post>(`/posts/${encodeURIComponent(id)}`, { signal });
}

export function getCategories(signal?: AbortSignal): Promise<Category[]> {
  return request<Category[]>("/categories", { signal });
}

export function createPost(input: CreatePostInput) {
  return withMutationToast(
    request<{ id: string }>("/posts", json("POST", input)),
    "Post published.",
  );
}

export function uploadPostImage(file: File) {
  const form = new FormData();
  form.append("file", file);
  return withMutationToast(
    request<UploadedImage>("/posts/image", { method: "POST", body: form }),
    "Image uploaded.",
  );
}

export function deletePost(id: string): Promise<{ id: string }> {
  return withMutationToast(
    request<{ id: string }>(`/posts/${encodeURIComponent(id)}`, { method: "DELETE" }),
    "Post deleted.",
  );
}

export function likePost(postId: string): Promise<LikeResult> {
  return withMutationToast(
    request<LikeResult>(`/posts/${encodeURIComponent(postId)}/likes`, { method: "POST" }),
    "Post liked.",
  );
}

export function unlikePost(postId: string): Promise<LikeResult> {
  return withMutationToast(
    request<LikeResult>(`/posts/${encodeURIComponent(postId)}/likes`, { method: "DELETE" }),
    "Like removed.",
  );
}

export function getComments(postId: string, page = 1, signal?: AbortSignal) {
  const params = new URLSearchParams({ page: String(page), limit: "10" });
  return request<CommentsResponse>(`/posts/${encodeURIComponent(postId)}/comments?${params.toString()}`, { signal });
}

export function createComment(postId: string, content: string): Promise<CreatedComment> {
  return withMutationToast(
    request<CreatedComment>(`/posts/${encodeURIComponent(postId)}/comments`, json("POST", { content })),
    "Comment added.",
  );
}

export function deleteComment(postId: string, commentId: string): Promise<DeletedComment> {
  return withMutationToast(
    request<DeletedComment>(`/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`, { method: "DELETE" }),
    "Comment deleted.",
  );
}

export function updatePost(id: string, input: UpdatePostInput): Promise<Post> {
  return withMutationToast(
    request<Post>(`/posts/${encodeURIComponent(id)}`, json("PATCH", input)),
    "Post updated.",
  );
}

export function sharePostLink(postId: string) {
  const url = `${window.location.origin}/dashboard/posts/${postId}`;
  if (!navigator.clipboard) return;
  void navigator.clipboard.writeText(url).then(
    () => toast.success("Link copied!", { position: "top-right" }),
    () => toast.error("Could not copy link.", { position: "top-right" }),
  );
}

export function getPostsByAuthor(authorId: string, signal?: AbortSignal ): Promise<Post[]> {
  return request<Post[]>(`/posts/author/${encodeURIComponent(authorId)}`, {signal});
}

export function relativeTime(iso: string, now = Date.now()): string {
  const seconds = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
