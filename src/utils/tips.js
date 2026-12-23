// 💡 What this phone has already shown: the guide at the start and the small tips on the pages
const GUIDE = "guide_seen";
const TIPS = "tips_seen";

export const guideSeen = () => localStorage.getItem(GUIDE) === "1";
export const markGuideSeen = () => localStorage.setItem(GUIDE, "1");

const seenTips = () => (localStorage.getItem(TIPS) || "").split(",");
export const tipSeen = (id) => seenTips().includes(id);
export const markTipSeen = (id) => localStorage.setItem(TIPS, [...seenTips(), id].filter(Boolean).join(","));
export const showTipsAgain = () => localStorage.removeItem(TIPS);
