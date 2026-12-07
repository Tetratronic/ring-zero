"use client";

import { Eye, Heart, MessageCircle, MoreVertical, Pencil, Send, Trash2, User, type LucideIcon } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { API_URL } from "@/lib/api";
import { getAvatarUrl, getShortInitials } from "@/lib/display-helpers";
import { relativeTime, type Post } from "@/lib/posts-api";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { linkify } from "@/lib/linkify";

export type PostCardProps = {
  post: Post;
  currentUserId?: string | null;
  canDelete?: boolean;
  clampContent?: boolean;
  onLike?: () => void;
  onComment?: () => void;
  onShare?: () => void;
  onOpen?: () => void;
  onViewProfile?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
};

function ActionButton({icon: Icon, label, count, active, className, onClick }: {
  icon: LucideIcon;
  label: string;
  count?: number;
  active?: boolean;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={(event) => {
        event.stopPropagation();
        onClick?.();
      }}
      className={cn(
        "flex items-center gap-2 rounded-full px-3 py-2 text-sm text-gray-400",
        className,
        active && "text-red-500",
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn("h-5 w-5", active && "fill-current")}
      />
      {typeof count === "number" && <span>{count}</span>}
    </button>
  );
}

function MenuItem({ icon: Icon, label, onClick, danger }: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className={cn(
        "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-base font-semibold text-white hover:bg-gray-800",
        danger && "text-red-500",
      )}
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
      {label}
    </button>
  );
}

export function PostCard({ post, currentUserId, canDelete: canDeleteProp = false, clampContent = true, onLike, onComment, onShare, onOpen, onViewProfile, onEdit, onDelete }: PostCardProps) {
  const profile = post.author.profile;
  const avatar = getAvatarUrl(post.team ? post.team.imageUrl : profile?.imageUrl);
  const name =
    post.team?.name ??
    ([profile?.name, profile?.lastName].filter(Boolean).join(" ") ||
      post.author.username);
  const handle = post.team?.slug ?? post.author.username;
  const initials = getShortInitials(name);
  const imageUrl = post.imageUrl ? `${API_URL}${post.imageUrl}` : undefined;

  const [menuOpen, setMenuOpen] = useState(false);
  const isOwner = Boolean(currentUserId && post.authorId === currentUserId);
  const canEdit = isOwner && Boolean(onEdit);
  const canDelete = (isOwner || canDeleteProp) && Boolean(onDelete);
  const hasMenu = Boolean(onViewProfile || onOpen || canEdit || canDelete);

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (!onOpen || event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen();
    }
  }
  return (
    <article
      onClick={onOpen}
      onKeyDown={handleKeyDown}
      role={onOpen ? "link" : undefined}
      tabIndex={onOpen ? 0 : undefined}
      className={cn(
        "w-full rounded-xl border border-black-950 bg-black-900 p-4 text-white",
        onOpen && "cursor-pointer",
      )}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar size="lg" className="shrink-0">
            {avatar ? <AvatarImage src={avatar} alt="" /> : null}
            <AvatarFallback className="bg-red-600 text-sm font-bold text-white">
              {initials}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0">
            <p className="truncate text-base font-bold text-white">{name}</p>
            <p className="flex items-center gap-1 text-base text-gray-400">
              <span className="truncate">@{handle}</span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">{relativeTime(post.createdAt)}</span>
            </p>
          </div>
        </div>

        {hasMenu && (
          <div onClick={(event) => event.stopPropagation()}>
            <Popover open={menuOpen} onOpenChange={setMenuOpen}>
              <PopoverTrigger
                aria-label="Post options"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-400 hover:bg-gray-800 hover:text-white"
              >
                <MoreVertical className="h-5 w-5" aria-hidden="true" />
              </PopoverTrigger>

              <PopoverContent
                align="end"
                sideOffset={8}
                onClick={(event) => event.stopPropagation()}
                className="w-48 gap-1 bg-gray-900 p-1 text-white"
              >
                {onViewProfile && (
                  <MenuItem
                    icon={User}
                    label="View profile"
                    onClick={() => {
                      setMenuOpen(false);
                      onViewProfile();
                    }}
                  />
                )}
                {onOpen && (
                  <MenuItem
                    icon={Eye}
                    label="View post"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpen();
                    }}
                  />
                )}
                {canEdit && (
                  <MenuItem
                    icon={Pencil}
                    label="Edit post"
                    onClick={() => {
                      setMenuOpen(false);
                      onEdit?.();
                    }}
                  />
                )}

                {canDelete && (
                  <MenuItem
                    icon={Trash2}
                    label="Delete post"
                    danger
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete?.();
                    }}
                  />
                )}
              </PopoverContent>
            </Popover>
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-col gap-3">
        <p
          className={cn(
            "whitespace-pre-wrap text-base leading-6 wrap-break-word text-white",
            clampContent && "max-h-40 overflow-hidden",
          )}
        >
          {linkify(post.content)}
        </p>

        {imageUrl && (
          <img
            src={imageUrl}
            alt=""
            loading="lazy"
            className="max-h-96 w-full rounded-xl border border-gray-800 object-cover"
          />
        )}
      </div>
      <div className="mt-3 flex items-center justify-evenly gap-1 border-t border-gray-800 pt-2">
        <ActionButton
          icon={MessageCircle}
          label="Comment"
          count={post.commentCount}
          onClick={onComment}
          className="hover:bg-gray-800 hover:text-red-500"
        />

        <ActionButton
          icon={Heart}
          label={post.likedByMe ? "Unlike" : "Like"}
          count={post.likeCount}
          active={post.likedByMe}
          onClick={onLike}
          className="hover:bg-gray-800 hover:text-red-500"
        />

        <ActionButton
          icon={Send}
          label="Share"
          onClick={onShare}
          className="hover:bg-gray-800 hover:text-red-500"
        />
      </div>
    </article>
  );
}
