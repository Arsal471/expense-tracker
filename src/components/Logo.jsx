// 👛 App logo (the same drawing as the app icon in /public)
function Logo({ className = "h-10 w-10" }) {
  return <img src="/favicon.svg" alt="Expense Tracker" className={"shrink-0 " + className} />;
}

export default Logo;
