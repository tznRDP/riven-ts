import { useEffect, useEffectEvent, useRef } from "react";

import { wentBackOrForward } from "./last-navigation.ts";

export function useOnReturn(onReturn: () => void) {
  const wasShown = useRef(false);
  const handleReturn = useEffectEvent(onReturn);

  useEffect(() => {
    if (wasShown.current || wentBackOrForward()) {
      handleReturn();
    }

    wasShown.current = true;
  }, []);
}
