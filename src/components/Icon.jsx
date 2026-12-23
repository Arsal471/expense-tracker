// ✏️ Line icons used across the app: <Icon name="bell" />
// They take the colour and size of the text around them.
const PATHS = {
  alert: <path d="M12 4 2.8 20h18.4zM12 10v4M12 17v.1" />,
  back: <path d="M20 12H5M11 6l-6 6 6 6" />,
  backspace: <path d="M9 5h12v14H9l-6-7zM12.5 9.5l5 5M17.5 9.5l-5 5" />,
  bank: <path d="M4 10l8-6 8 6zM6 10v7M10 10v7M14 10v7M18 10v7M4 20h16" />,
  bell: <path d="M6 17V11a6 6 0 0 1 12 0v6l2 1H4zM10 21h4" />,
  book: <path d="M6 3h13v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 3v18M12 8h4M12 12h4" />,
  calendar: <><path d="M4 6h16v14H4zM4 10.5h16M8 3.5V8M16 3.5V8" /><path d="M12 13v2.5h2.5" /></>,
  cash: <><path d="M3 6h18v12H3z" /><circle cx="12" cy="12" r="2.6" /></>,
  chart: <path d="M4 20h16M7 16v-5M12 16V6M17 16v-8" />,
  chat: <path d="M4 5h16v11H10l-5 4v-4H4z" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  chevron: <path d="M6 9l6 6 6-6" />,
  clip: <path d="M8 12.5l6-6a3 3 0 0 1 4.3 4.3l-8 8a5 5 0 0 1-7.1-7.1l7.5-7.5" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  down: <path d="M12 4v15M6 13l6 6 6-6" />,
  download: <path d="M12 4v11M7 11l5 5 5-5M4 20h16" />,
  edit: <path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" />,
  gear: <><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.6" /><circle cx="8" cy="17" r="2.6" /></>,
  home: <path d="M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6" />,
  link: <path d="M10 14a4 4 0 0 0 6 .4l3-3a4.2 4.2 0 0 0-6-6l-1.5 1.5M14 10a4 4 0 0 0-6-.4l-3 3a4.2 4.2 0 0 0 6 6l1.5-1.5" />,
  logout: <path d="M14 4H5v16h9M10 12h10M16 8l4 4-4 4" />,
  mail: <path d="M3 6h18v12H3zM3 7l9 7 9-7" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  minus: <path d="M5 12h14" />,
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />,
  pdf: <><path d="M6 9V3h8l4 4v2M6 18v3h12v-3M14 3v4h4" /><path strokeWidth="1.4" d="M5 16v-4.5h1.4a1.3 1.3 0 0 1 0 2.7H5M10.4 16v-4.5h1a2.2 2.2 0 0 1 0 4.5zM16.6 16v-4.5H19M16.6 13.8h2" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  receipt: <path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" />,
  repeat: <path d="M4 11V9a3 3 0 0 1 3-3h12M16 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H5M8 21l-3-3 3-3" />,
  search: <><circle cx="11" cy="11" r="6" /><path d="M16 16l4 4" /></>,
  send: <path d="M4 12l16-8-6 16-3-6z" />,
  sort: <path d="M4 7h9M4 12h7M4 17h5M18 5v14M15 8l3-3 3 3M15 16l3 3 3-3" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19" /></>,
  swap: <path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4" />,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6" />,
  undo: <path d="M9 5L4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3" />,
  up: <path d="M12 20V5M6 11l6-6 6 6" />,
  upload: <path d="M12 16V5M7 9l5-5 5 5M4 20h16" />,
  wallet: <path d="M4 7h15v12H4zM4 7l11-3v3M15 13h4" />,
  whatsapp: <><path d="M4 20l1.2-4A8.3 8.3 0 1 1 8.2 19z" /><path d="M9 8.5c0 3.5 3 6.5 6.3 6.5l.7-1.7-2-1-1 .9a5 5 0 0 1-2.2-2.2l.9-1-1-2z" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-5 4-7 8-7s7 2 8 7" /></>,
};

// these point sideways, so they turn around in Urdu
const MIRROR = ["back", "logout", "undo"];

function Icon({ name, className = "" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={"inline-block h-[1.2em] w-[1.2em] shrink-0 align-[-0.25em] " + (MIRROR.includes(name) ? "rtl:-scale-x-100 " : "") + className}
    >
      {PATHS[name]}
    </svg>
  );
}

export default Icon;
