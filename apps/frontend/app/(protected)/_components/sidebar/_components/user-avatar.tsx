import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "#components/_ui/avatar.tsx";
import { getInitials } from "#lib/utils.ts";

import type { User } from "#lib/auth/types.ts";

/** The signed-in user's picture, or their initials without one. */
export function UserAvatar({ user }: { user: Pick<User, "image" | "name"> }) {
  return (
    <Avatar>
      {user.image && <AvatarImage src={user.image} alt={user.name} />}
      <AvatarFallback className="bg-primary text-primary-foreground">
        {getInitials(user.name)}
      </AvatarFallback>
    </Avatar>
  );
}
