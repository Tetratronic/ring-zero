import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getAvatarUrl, getShortInitials } from "@/lib/display-helpers";

/** Small avatar used in user search results and the team members list. */
export default function UserAvatar({
  name,
  imageUrl,
}: {
  name: string | null;
  imageUrl?: string | null;
}) {
  const avatarSrc = getAvatarUrl(imageUrl);

  return (
    <Avatar>
      {avatarSrc && <AvatarImage src={avatarSrc} />}
      <AvatarFallback>{getShortInitials(name)}</AvatarFallback>
    </Avatar>
  );
}
