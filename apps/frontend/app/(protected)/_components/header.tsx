"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useDebounce, useEvent, useLifecycles, useUnmount } from "react-use";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "#components/_ui/input-group.tsx";
import { Kbd } from "#components/_ui/kbd.tsx";

import { useRoomAboveKeyboard } from "./_hooks/use-room-above-keyboard.ts";

import type { RedirectType } from "next/dist/client/components/redirect-error";
import type { ReactNode } from "react";

interface HeaderProps {
  modifierKey: "⌘" | "⌃";
  /** What a phone has at the end of the bar, in place of the shortcut */
  children?: ReactNode;
}

/**
 * Bar with the global search input (focused with ⌘/Ctrl+K) that navigates to
 * the explore page. It's at the top, or at the bottom on a phone, where the
 * thumb is.
 */
export function Header({ modifierKey, children }: HeaderProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  // Local input value state to decouple from URL updates whilst typing
  const inputRef = useRef<HTMLInputElement | null>(null);

  const form = useForm({
    defaultValues: { query: searchParams.get("query") ?? "" },
  });

  const inputValue = useWatch({
    control: form.control,
    name: "query",
  });

  function onKeyDown(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();

      inputRef.current?.focus();
    }
  }

  useLifecycles(
    () => {
      document.addEventListener("keydown", onKeyDown);
    },
    () => {
      document.removeEventListener("keydown", onKeyDown);
    },
  );

  useEffect(() => {
    // Sync external URL changes to input, but avoid overwriting whilst typing
    const urlQuery = searchParams.get("query") ?? "";

    // Only update if the value is different and we aren't focused
    // Or if we just navigated to a completely different page/query via link
    if (
      urlQuery !== form.getValues("query") &&
      inputRef.current !== document.activeElement
    ) {
      form.reset({ query: urlQuery });
    }
  }, [searchParams, form]);

  function navigateToSearch(query: string) {
    const isExplorePage = pathname === "/explore";
    const navigationType: RedirectType = isExplorePage ? "replace" : "push";
    // On Explore, a search stays on the tab that's selected
    const type = isExplorePage ? searchParams.get("type") : null;
    const tab = type ? `&type=${encodeURIComponent(type)}` : "";
    const navigationUrl =
      `/explore?query=${encodeURIComponent(query)}${tab}` as const;

    router[navigationType](navigationUrl, { scroll: false });
  }

  const onSubmit = form.handleSubmit(({ query }) => {
    navigateToSearch(query);
  });

  const [, cancelNavigateToSearch] = useDebounce(
    () => {
      if (form.getFieldState("query").isDirty) {
        void onSubmit();
      }
    },
    300,
    [inputValue],
  );

  useEvent(
    "riven:search",
    ({ detail: { query } }: CustomEvent<{ query: string }>) => {
      if (query) {
        form.setValue("query", query);

        inputRef.current?.focus();

        navigateToSearch(query);
      }
    },
  );

  useUnmount(cancelNavigateToSearch);

  useRoomAboveKeyboard(inputRef);

  return (
    <header
      className="
        pointer-events-none absolute left-0 z-50 flex h-20 w-full items-center
        bg-linear-to-b from-black/50 to-transparent px-4 transition-all
        duration-500
        max-md:bottom-0 max-md:h-(--phone-bar-height) max-md:bg-linear-to-t
        max-md:from-black/90
        md:top-0 md:px-16
      "
    >
      <div
        className="
          pointer-events-auto flex w-full items-center justify-between
          md:gap-6
        "
      >
        <form
          className="
            mx-auto w-full max-w-lg transition-all duration-300
            focus-within:max-w-xl
          "
          onSubmit={(event) => {
            void onSubmit(event);

            // Closes a phone's keyboard, which covers half of the results
            if (globalThis.matchMedia("(pointer: coarse)").matches) {
              inputRef.current?.blur();
            }
          }}
        >
          <InputGroup
            className="
              h-11 w-full rounded-full border border-white/5 bg-white/5
              shadow-lg backdrop-blur-xl transition-all duration-300
              focus-within:border-white/10 focus-within:bg-black/40
              focus-within:ring-1 focus-within:ring-white/20
              hover:bg-white/10
              max-md:border-white/10 max-md:bg-zinc-900/80
              max-md:focus-within:bg-zinc-900/90
            "
          >
            <InputGroupAddon align="inline-start" className="pl-4">
              <Search className="size-4 text-white/50" />
            </InputGroupAddon>
            <Controller
              name="query"
              control={form.control}
              render={({ field }) => (
                <InputGroupInput
                  {...field}
                  ref={(el) => {
                    field.ref(el);

                    inputRef.current = el;
                  }}
                  placeholder="Search movies, shows, people..."
                  aria-label="Search"
                  // On a phone, Safari zooms in on an input with text below
                  // 16px, so only the placeholder is smaller than that
                  className="
                    font-medium text-ellipsis
                    placeholder:text-sm placeholder:text-white/40
                  "
                  autoComplete="off"
                  enterKeyHint="search"
                />
              )}
            />
            <InputGroupAddon
              align="inline-end"
              className="
                pr-4
                max-md:hidden
              "
            >
              <Kbd
                className="
                  h-5 min-h-0 border-white/10 bg-white/5 px-1.5 text-[10px]
                  text-white/50
                "
              >
                {modifierKey} K
              </Kbd>
            </InputGroupAddon>
            {children && (
              <div
                className="
                  flex items-center gap-1 pr-0.5
                  md:hidden
                "
              >
                <div className="h-5 w-px bg-white/15" />
                {children}
              </div>
            )}
          </InputGroup>
        </form>

        <div className="flex items-center gap-2">
          <div className="md:hidden">
            {/* <NotificationCenter className="bg-background/60 rounded-xl backdrop-blur-md" /> */}
          </div>
        </div>
      </div>
    </header>
  );
}
