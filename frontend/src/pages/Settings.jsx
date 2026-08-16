import { useEffect, useState } from "react";
import { Palette, Send, Settings as SettingsIcon } from "lucide-react";
import { THEMES } from "../constants";
import { useThemeStore } from "../store/useThemeStore";
import ScrollContainer from "../components/scrollbarContainer";

const PREVIEW_MESSAGES = [
  { id: 1, content: "Hey! whats going on?", isSent: false },
  { id: 2, content: "just chillin.", isSent: true },
];

const SETTINGS_NAV = [
  { id: "theme", label: "Theme", icon: Palette, description: "" },
];

const ThemePanel = () => {
  const { theme, previewTheme, selectPreview, applyTheme, cancelPreview } =
    useThemeStore();
  const [draft, setDraft] = useState(previewTheme ?? theme);

  useEffect(() => {
    setDraft(previewTheme ?? theme);
  }, [theme, previewTheme]);

  const activePreview = previewTheme ?? draft;
  const hasPendingChange = activePreview !== theme;

  const onSelect = (next) => {
    setDraft(next);
    selectPreview(next);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">Theme</h2>
        <p className="text-sm text-base-content/70">
          Preview a theme, then apply it. Scroll sideways for more.
        </p>
      </div>

      {/* Exactly 2 rows, scroll horizontally */}
      <div className="overflow-x-auto pb-1">
        <div
          className="grid grid-rows-2 grid-flow-col auto-cols-[4.75rem] gap-2 w-max"
          role="listbox"
          aria-label="Theme options"
        >
          {THEMES.map((t) => (
            <button
              key={t}
              type="button"
              role="option"
              aria-selected={activePreview === t}
              className={`flex w-[4.75rem] flex-col items-center gap-1 rounded-lg p-1.5 transition-colors ${
                activePreview === t
                  ? "bg-base-200 ring-2 ring-primary"
                  : "hover:bg-base-200/50"
              }`}
              onClick={() => onSelect(t)}
              aria-label={`Preview ${t} theme`}
            >
              <div
                className="relative h-7 w-full overflow-hidden rounded-md"
                data-theme={t}
              >
                <div className="absolute inset-0 grid grid-cols-4 gap-px p-0.5">
                  <div className="rounded-sm bg-primary" />
                  <div className="rounded-sm bg-secondary" />
                  <div className="rounded-sm bg-accent" />
                  <div className="rounded-sm bg-neutral" />
                </div>
              </div>
              <span className="w-full truncate text-center text-[10px] font-medium leading-tight">
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={!hasPendingChange}
          onClick={applyTheme}
        >
          Apply
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={!hasPendingChange}
          onClick={() => {
            cancelPreview();
            setDraft(theme);
          }}
        >
          Cancel
        </button>
        {hasPendingChange && (
          <span className="text-sm text-base-content/60">
            Previewing <strong>{activePreview}</strong> — app still uses{" "}
            <strong>{theme}</strong>
          </span>
        )}
      </div>

      <h3 className="text-base font-semibold">Preview</h3>
      <div
        className="overflow-hidden rounded-xl border border-base-300 bg-base-100 shadow-lg"
        data-theme={activePreview}
      >
        <div className="bg-base-200 p-3">
          <div className="mx-auto max-w-md">
            <div className="overflow-hidden rounded-xl bg-base-100 shadow-sm">
              <div className="border-b border-base-300 bg-base-100 px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary font-medium text-primary-content">
                    J
                  </div>
                  <div>
                    <h3 className="text-sm font-medium">John Doe</h3>
                    <p className="text-xs text-base-content/70">Online</p>
                  </div>
                </div>
              </div>

              <div className="max-h-[160px] min-h-[160px] space-y-3 overflow-y-auto bg-base-100 p-3">
                {PREVIEW_MESSAGES.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${message.isSent ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-xl p-2.5 shadow-sm ${
                        message.isSent
                          ? "bg-primary text-primary-content"
                          : "bg-base-200"
                      }`}
                    >
                      <p className="text-sm">{message.content}</p>
                      <p
                        className={`mt-1 text-[10px] ${
                          message.isSent
                            ? "text-primary-content/70"
                            : "text-base-content/70"
                        }`}
                      >
                        12:00 PM
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex gap-2 border-t border-base-300 bg-base-100 p-3">
                <input
                  type="text"
                  className="input input-bordered h-9 flex-1 text-sm"
                  value="This is a preview"
                  readOnly
                />
                <button
                  type="button"
                  className="btn btn-primary h-9 min-h-0"
                  tabIndex={-1}
                >
                  <Send size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const Settings = () => {
  const [section, setSection] = useState("theme");

  return (
    <ScrollContainer className="h-full w-full overflow-hidden">
      {/* Flush to the app nav — no centered container gap */}
      <div className="flex h-full w-full flex-col gap-4 p-4 md:flex-row md:gap-6 md:p-5">
        <aside className="w-full shrink-0 md:w-52">
          <div className="mb-3 flex items-center gap-2">
            <SettingsIcon size={20} />
            <h1 className="text-lg font-semibold">Settings</h1>
          </div>
          <nav className="menu rounded-box bg-base-100 p-2 shadow-sm ring-1 ring-base-300">
            {SETTINGS_NAV.map(({ id, label, icon: Icon, description }) => (
              <li key={id}>
                <button
                  type="button"
                  className={section === id ? "active" : ""}
                  onClick={() => setSection(id)}
                  aria-current={section === id ? "page" : undefined}
                >
                  <Icon size={18} />
                  <span>
                    <span className="block font-medium">{label}</span>
                    <span className="block text-xs font-normal opacity-60">
                      {description}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 flex-1">
          {section === "theme" && <ThemePanel />}
        </main>
      </div>
    </ScrollContainer>
  );
};

export default Settings;
