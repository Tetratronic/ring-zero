"use client";
import { useRouter } from "next/navigation";
import { CreatePost } from "@/components/ui/create-post";

export default function CreatePostPage() {
  const router = useRouter();
  return (
    <CreatePost
      onClose={() => router.push("/dashboard")}
      onCreated={(id) => router.push(`/dashboard/posts/${id}`)}
    />
  );
}