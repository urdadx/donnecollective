import { useEffect } from "react";

import "./admin.css";

// The DONNE admin theme lives on <html> so dialogs and sheets rendered in portals pick it up too.
export function useAdminTheme() {
  useEffect(() => {
    document.documentElement.classList.add("donne-admin");
    return () => document.documentElement.classList.remove("donne-admin");
  }, []);
}
