export default {
   description: "Unlocks Nitro stream resolutions and frame rates through Phoenix's Nitro override, with Staff Unlock on (Desktop)",
   version: "1.0.0",
   author: "GautamMIH",
   enabled: false,
   warning: "Needs Staff Unlock in Sunbird settings → General. Makes your client act as Nitro, so other Nitro-only options may appear and fail. Bypassing Nitro limits breaks Discord's Terms of Service.",
   // `discord` for the client's own premium override and stream commands. `gateway` to rerun after login.
   permissions: ["gateway", "discord"],
} satisfies Phoenix.Manifest;
