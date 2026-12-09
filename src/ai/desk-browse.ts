// Browse mode for the Desk: the phone and no-model path that lists sections as tiles instead of running the local model.
const MODE_KEY = "desk-mode";

export function isMobileDevice(): boolean {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ||
    matchMedia("(max-width: 640px) and (pointer: coarse)").matches;
}

export function mountDeskBrowse({
  canRun, downloadNote, isWarm, mobile,
}: {
  canRun: boolean;
  downloadNote: string;
  /** True when this browser already holds a saved copy of the model, so the notice promises a short
   *  load instead of a download. Read on every render; call refresh() after it changes. */
  isWarm?: () => boolean;
  mobile: MediaQueryList;
}) {
  // A phone, a viewport at phone width, or the shell's preview toggle set to mobile all count as
  // mobile, and the Desk re-renders whenever the last two change.
  const device = isMobileDevice();
  const phoneView = () => device || mobile.matches || document.body.dataset.viewport === "mobile";
  let preferred: "browse" | "local" = "local";
  try { if (sessionStorage.getItem(MODE_KEY) === "browse") preferred = "browse"; } catch { /* storage may be blocked */ }
  let failed = false;
  const allowsModel = () => !phoneView() && canRun && !failed && preferred === "local";
  const panel = document.querySelector<HTMLElement>("#desk-browse");
  // Browse lists the same sections as the rail's app dock, copied from it so the two never drift.
  const tiles = document.querySelector<HTMLElement>("[data-browse-tiles]");
  if (tiles && !tiles.childElementCount) {
    for (const item of document.querySelectorAll<HTMLAnchorElement>(".app-dock a.app-dock__item")) {
      const tile = document.createElement("a");
      tile.className = "browse-tile";
      tile.href = item.getAttribute("href") ?? "/";
      const current = item.getAttribute("aria-current");
      if (current) tile.setAttribute("aria-current", current);
      const icon = item.querySelector(".app-dock__icon")?.cloneNode(true);
      if (icon) tile.append(icon);
      const label = document.createElement("span");
      label.textContent = item.querySelector(".app-dock__label")?.textContent?.trim() ?? "";
      tile.append(label);
      tiles.append(tile);
    }
  }
  const intro = document.querySelector<HTMLElement>("[data-browse-intro]");
  const assistant = document.querySelector<HTMLElement>(".assistant");
  const chatTab = assistant?.querySelector<HTMLButtonElement>('[data-shell-mode="chat"]');
  const browseTab = assistant?.querySelector<HTMLButtonElement>('[data-shell-mode="browse"]');
  const log = assistant?.querySelector<HTMLElement>(".assistant__log");
  // The download cost is said in the chat itself: a second desk bubble under the greeting, shown
  // only while the conversation has not started, because the first message starts the download.
  const showModelNotice = (local: boolean) => {
    if (!log) return;
    log.querySelectorAll("[data-model-notice]").forEach((notice) => notice.remove());
    if (!local || log.querySelector('.chat-message[data-role="you"]')) return;
    const message = document.createElement("div");
    message.className = "chat-message";
    message.dataset.role = "ai";
    message.dataset.modelNotice = "";
    message.dataset.surface = "desk-model-notice";
    const who = document.createElement("span");
    who.className = "chat-message__who";
    who.textContent = "Desk";
    const body = document.createElement("span");
    body.className = "chat-message__body";
    body.textContent = isWarm?.()
      ? "I run on your device. Your copy is saved here, so I'll be ready in a few seconds."
      : `I run on your device. ${downloadNote}`;
    message.append(who, body);
    log.append(message);
  };
  // The download question. The desk's own bubble already says what is being asked, so this adds only the
  // two buttons to the newest Desk message and resolves with the visitor's choice. A yes is remembered for
  // the tab, so a later page in the same tab does not ask again while the files are loading or saved. A
  // second ask while one is open shares the same answer instead of stacking another pair of buttons.
  const DOWNLOAD_KEY = "desk-download-ok:";
  let pendingDownload: Promise<boolean> | null = null;
  const askDownload = ({ id, downloadMB }: { id: string; downloadMB: number }): Promise<boolean> => {
    try { if (sessionStorage.getItem(DOWNLOAD_KEY + id) === "yes") return Promise.resolve(true); } catch { /* storage may be blocked */ }
    if (pendingDownload) return pendingDownload;
    const bubbles = log?.querySelectorAll<HTMLElement>('.chat-message[data-role="ai"]');
    const target = bubbles?.length ? bubbles[bubbles.length - 1] : null;
    // With nowhere to show the question the answer is no, so nothing downloads without being asked.
    if (!target) return Promise.resolve(false);
    pendingDownload = new Promise<boolean>((resolve) => {
      const actions = document.createElement("div");
      actions.className = "chat-message__actions";
      actions.dataset.downloadChoice = "";
      actions.setAttribute("role", "group");
      actions.setAttribute("aria-label", "Download the on-device model?");
      const yes = document.createElement("button");
      yes.type = "button";
      yes.className = "btn";
      yes.dataset.variant = "soft";
      yes.dataset.download = "yes";
      yes.textContent = `Download ${downloadMB} MB`;
      const no = document.createElement("button");
      no.type = "button";
      no.className = "btn";
      no.dataset.variant = "outline";
      no.dataset.download = "no";
      no.textContent = "Not now";
      actions.append(yes, no);
      target.append(actions);
      actions.addEventListener("click", (event) => {
        const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-download]") : null;
        if (!button) return;
        const agreed = button.dataset.download === "yes";
        actions.remove();
        pendingDownload = null;
        if (agreed) { try { sessionStorage.setItem(DOWNLOAD_KEY + id, "yes"); } catch { /* the tab just asks again */ } }
        resolve(agreed);
      });
      yes.focus();
    });
    return pendingDownload;
  };
  const selectDeskPane = () => {
    if (!assistant || !panel) return;
    const browse = !allowsModel();
    assistant.dataset.mode = browse ? "browse" : "chat";
    for (const pane of assistant.querySelectorAll<HTMLElement>(".assistant__pane"))
      pane.hidden = pane.dataset.pane !== assistant.dataset.mode;
    for (const tab of assistant.querySelectorAll<HTMLElement>("[data-shell-mode]"))
      tab.setAttribute("aria-selected", String(tab.dataset.shellMode === assistant.dataset.mode));
  };
  const entryLabels = [...document.querySelectorAll<HTMLElement>("[data-desk-browse-label]")]
    .map((element) => ({ element, local: element.textContent, browse: element.dataset.deskBrowseLabel }));
  const render = () => {
    const phone = phoneView();
    const local = allowsModel();
    document.body.dataset.deskMode = local ? "local" : "browse";
    if (chatTab) chatTab.hidden = phone || !canRun || failed;
    if (browseTab) browseTab.hidden = false;
    for (const label of entryLabels) label.element.textContent = local ? label.local : label.browse ?? "";
    showModelNotice(local);
    if (assistant?.dataset.mode === "chat" || assistant?.dataset.mode === "browse") selectDeskPane();
    if (intro) {
      intro.textContent = phone
        ? "Pick a section or open a recent update. No AI model runs on mobile."
        : failed || !canRun
          ? "Local AI is unavailable here. You can still open recent updates and shortcuts."
          : "Open a recent update or jump to a section.";
    }
  };

  function choose(mode: "browse" | "local") {
    preferred = mode;
    try { sessionStorage.setItem(MODE_KEY, mode); } catch { /* current page still works */ }
    render();
  }
  chatTab?.addEventListener("click", () => choose("local"));
  browseTab?.addEventListener("click", () => choose("browse"));
  mobile.addEventListener("change", render);
  new MutationObserver(render).observe(document.body, { attributes: true, attributeFilter: ["data-viewport"] });
  render();

  // The shared shell's focus links target the chat composer. In Browse, open the same panel
  // and move focus to a visible control instead.
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element) || !event.target.closest('[data-shell="focus-chat"]')) return;
    const shell = document.querySelector(".app-shell");
    if (!shell || !panel) return;
    event.preventDefault();
    event.stopPropagation();
    selectDeskPane();
    shell.removeAttribute("data-aside-hidden");
    if (mobile.matches) shell.setAttribute("data-aside-open", "true");
    if (allowsModel()) assistant?.querySelector<HTMLElement>('[data-surface="chat-input"]')?.focus();
    else browseTab?.focus();
  }, true);

  const recent = panel?.querySelector<HTMLElement>("[data-desk-recent]");
  const shell = assistant?.closest(".app-shell");
  if (recent && panel && shell) {
    const endpoint = new URL("../../../recent.json", import.meta.url);
    const base = new URL(".", endpoint);
    let pending = false;
    const visible = () => !document.hidden && !panel.hidden &&
      !shell.hasAttribute("data-aside-hidden") && (!mobile.matches || shell.hasAttribute("data-aside-open"));
    const refreshRecent = async () => {
      if (!visible() || pending) return;
      pending = true;
      try {
        const response = await fetch(endpoint, { cache: "no-cache" });
        if (!response.ok) return;
        const data: unknown = await response.json();
        if (!Array.isArray(data) || !visible()) return;
        const rows: HTMLAnchorElement[] = [];
        for (const item of data.slice(0, 4)) {
          if (typeof item?.href !== "string" || !/^\/(?:notes|calendar)\//.test(item.href) ||
              typeof item.title !== "string" || typeof item.kindLabel !== "string") continue;
          const url = new URL("." + item.href, base);
          if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) continue;
          const link = document.createElement("a");
          link.className = "recent__item";
          link.href = url.href;
          const kind = document.createElement("span");
          kind.className = "recent__type";
          kind.textContent = item.kindLabel;
          const title = document.createElement("span");
          title.className = "recent__name";
          title.textContent = item.title;
          link.append(kind, title);
          rows.push(link);
        }
        const current = [...recent.querySelectorAll<HTMLAnchorElement>("a")];
        if (current.length === rows.length && rows.every((row, i) =>
          row.href === current[i]?.href &&
          row.firstElementChild?.textContent === current[i]?.querySelector(".recent__type")?.textContent &&
          row.lastElementChild?.textContent === current[i]?.querySelector(".recent__name")?.textContent)) return;
        if (!recent.contains(document.activeElement)) recent.replaceChildren(...rows);
      } catch { /* Keep the updates already on screen if the connection drops. */ }
      finally { pending = false; }
    };
    const observer = new MutationObserver(() => void refreshRecent());
    observer.observe(panel, { attributes: true, attributeFilter: ["hidden"] });
    observer.observe(shell, { attributes: true, attributeFilter: ["data-aside-open", "data-aside-hidden"] });
    document.addEventListener("visibilitychange", refreshRecent);
    setInterval(refreshRecent, 60_000);
    void refreshRecent();
  }

  return {
    allowsModel,
    askDownload,
    refresh: render,
    markFailed() { failed = true; render(); },
  };
}
