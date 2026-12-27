"use client";

import { LogOut } from "lucide-react";

import { logout } from "#app/(protected)/_actions/logout.action.ts";
import { Button } from "#components/_ui/button.tsx";

interface LogOutButtonProps {
  onLogOut?: () => void;
}

export function LogOutButton({ onLogOut }: LogOutButtonProps) {
  return (
    <Button
      onClick={() => {
        onLogOut?.();

        void logout();
      }}
      variant="ghost"
      size="icon"
      className="size-10 cursor-pointer rounded-md"
      aria-label="Logout"
    >
      <LogOut className="size-5" />
    </Button>
  );
}
