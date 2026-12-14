import { useEffect } from "react";

const STORE_NAME = "Drape";

/**
 * Sets document.title using the "<Page> · Drape" convention.
 */
export default function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · ${STORE_NAME}` : STORE_NAME;
  }, [title]);
}
