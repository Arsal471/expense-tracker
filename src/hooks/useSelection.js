import { useState } from "react";

// ☑️ Choosing several rows of a list, for <SelectBar />.
// ids = the rows that can be chosen now. A row that leaves the list (filter, deleted elsewhere) is no longer chosen
export function useSelection(ids) {
  const [on, setOn] = useState(false);
  const [chosen, setChosen] = useState(() => new Set());
  const picked = ids.filter((id) => chosen.has(id));

  return {
    ids,
    on: on && ids.length > 0,
    picked,
    has: (id) => chosen.has(id),
    can: (id) => ids.includes(id),
    start: () => { setChosen(new Set()); setOn(true); },
    stop: () => setOn(false),
    toggle: (id) =>
      setChosen((old) => {
        const next = new Set(old);
        if (!next.delete(id)) next.add(id);
        return next;
      }),
    toggleAll: () => setChosen(new Set(picked.length === ids.length ? [] : ids)),
  };
}
