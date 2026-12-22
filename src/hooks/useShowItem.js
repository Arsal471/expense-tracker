import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";

// 👉 /khata/<id>?show=<item>: scrolls to that item and lights it up for a moment.
// The item needs id="item-<item>". ready = the list is on the screen
export function useShowItem(ready) {
  const [params] = useSearchParams();
  const show = params.get("show");
  useEffect(() => {
    if (!ready || !show) return;
    const el = document.getElementById("item-" + show);
    if (!el) return;
    el.closest("details")?.setAttribute("open", "");
    el.scrollIntoView({ block: "center" });
    el.classList.add("show-item");
    const id = setTimeout(() => el.classList.remove("show-item"), 2500);
    return () => clearTimeout(id);
  }, [ready, show]);
}
