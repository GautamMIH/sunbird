// Port of FakeNitro's "enableStreamQualityBypass" to Sunbird.
//
// Vencord unlocks Nitro stream quality by patching the web client's JS. Phoenix
// is Rust, and its own `stream_options` command shows the rule: everything above
// 720p30 needs Nitro or a boosted server. Faking `premium_type` or the servers'
// `premium_tier` doesn't move it. Phoenix does have a staff-only Nitro override
// (`set_premium_type_override`), and Sunbird's own "Staff Unlock" switch
// (Sunbird settings → General) makes the client treat you as staff. With that
// switch on, this plugin sets the override to Nitro Standard at startup.
//
// Only this client changes. Discord's servers still know your real plan.

type OverrideId = "none" | "tier_0" | "tier_1" | "tier_2";

interface OverrideState {
  applies: boolean;
  option: OverrideId | null;
}

interface StreamOption {
  allowed: boolean;
  fps: number;
  requires: string | null;
  resolution: number;
}

const TAG = "stream-quality:";

const settings = phoenix.settings.define({
  enabled: {
    type: "switch",
    title: "Nitro override at startup",
    description:
      "Sets Phoenix's staff-only Nitro override to Nitro Standard. Needs Sunbird's Staff Unlock (Sunbird settings → General).",
    default: true,
    onChange(on) {
      void (on ? applyOverride(true) : clearOverride());
    },
  },
  check: {
    type: "button",
    title: "Check stream options",
    onPress() {
      void checkOptions();
    },
  },
  apply: {
    type: "button",
    title: "Apply override now",
    onPress() {
      void applyOverride(true);
    },
  },
  clear: {
    type: "button",
    title: "Clear override",
    onPress() {
      void clearOverride();
    },
  },
  set1080: {
    type: "button",
    title: "Set stream to 1080p 60 fps",
    onPress() {
      void setQuality(1080, 60);
    },
  },
  setSource: {
    type: "button",
    title: "Set stream to source 60 fps",
    onPress() {
      void setQuality(0, 60);
    },
  },
});

async function show(title: string, text: string): Promise<void> {
  phoenix.log.info(`${TAG} ${title}: ${text}`);
  try {
    const picked = await phoenix.ui.showSheet({ title, text, monospace: true, options: ["Copy"] });
    if (picked === 0) phoenix.ui.copy(`${title}\n${text}`);
  } catch {
    phoenix.ui.toast(text.split("\n")[0] ?? text);
  }
}

const readOverride = () => phoenix.discord.command<OverrideState>("premium_type_override", {});

/** Sets the override and reports whether Phoenix applies it. */
async function applyOverride(loud: boolean): Promise<void> {
  try {
    await phoenix.discord.command("set_premium_type_override", { option: "tier_2" });
    const state = await readOverride();
    if (state.applies) {
      phoenix.log.info(`${TAG} Nitro override applied`);
      if (loud) phoenix.ui.toast("Nitro override on: higher stream quality unlocked");
    } else {
      const text = `Override set to ${state.option ?? "nothing"}, but Phoenix isn't applying it. Turn on Staff Unlock in Sunbird settings → General, then restart Discord.`;
      phoenix.log.warn(`${TAG} ${text}`);
      if (loud) await show("Nitro override", text);
    }
  } catch (err) {
    phoenix.log.warn(`${TAG} applying the override failed: ${err}`);
    if (loud) await show("Nitro override", `error: ${err}`);
  }
}

async function clearOverride(): Promise<void> {
  try {
    await phoenix.discord.command("set_premium_type_override", { option: null });
    phoenix.ui.toast("Nitro override cleared");
  } catch (err) {
    await show("Nitro override", `error: ${err}`);
  }
}

async function checkOptions(): Promise<void> {
  try {
    const [state, options] = await Promise.all([
      readOverride(),
      phoenix.discord.command<StreamOption[]>("stream_options", {}),
    ]);
    const lines = options.map(
      (o) =>
        `${o.allowed ? "unlocked" : "locked  "}  ${o.resolution === 0 ? "source" : `${o.resolution}p`} ${o.fps}fps` +
        (o.allowed || !o.requires ? "" : `  (needs ${o.requires})`)
    );
    const unlocked = options.filter((o) => o.allowed).length;
    await show(
      "Stream options",
      [
        `${unlocked}/${options.length} unlocked`,
        `override: ${state.option ?? "none"}, applies: ${state.applies}`,
        "",
        ...lines,
      ].join("\n")
    );
  } catch (err) {
    await show("Stream options", `error: ${err}`);
  }
}

async function setQuality(resolution: number, fps: number): Promise<void> {
  const label = resolution === 0 ? "source" : `${resolution}p`;
  try {
    await phoenix.discord.command("set_stream_quality", { resolution, fps });
    phoenix.ui.toast(`Stream quality set to ${label} ${fps} fps`);
  } catch (err) {
    await show("Set stream quality", `error: ${err}`);
  }
}

// Commands reject until the client is up, so wait for login, then retry a few times.
let applied = false;
async function applyAtStartup(): Promise<void> {
  if (!settings.enabled || applied) return;
  for (let attempt = 0; attempt < 5 && !applied; attempt++) {
    await phoenix.sleep(3000 + attempt * 3000);
    try {
      await readOverride();
      applied = true;
      await applyOverride(false);
    } catch {
      // The client isn't ready yet.
    }
  }
}

if (phoenix.gateway.ready) {
  phoenix.on(phoenix.gateway.ready, () => {
    applied = false;
    void applyAtStartup();
  });
}
// Also covers turning the plugin on while Discord is already running.
void applyAtStartup();
