import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "#components/_ui/avatar.tsx";
import { getInitials } from "#lib/utils.ts";

import type { User } from "#lib/auth/types.ts";

interface UserAvatarProps {
  className?: string;
  user: User | undefined;
}

/** The signed-in user's picture, or their initials without one. */
export function UserAvatar({ className, user }: UserAvatarProps) {
  return (
    <Avatar className={className}>
      {user?.image && <AvatarImage src={user.image} alt={user.name} />}
      <AvatarFallback className="bg-primary text-primary-foreground">
        {getInitials(user?.name ?? "Guest")}
      </AvatarFallback>
    </Avatar>
  );
}
