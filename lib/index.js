// Host half of dsh-conversation-theme.
//
// Registers the `conversation-theme` user-settings namespace so the browser
// half can persist the chosen conversation-background preset:
//   { preset: "pure-black" | "official" | ... }
// The Cordis loader also requires an "apply" method on every entry — the
// settings registration IS this entry's host behavior.

import { settingsNamespace } from "@deepseek-ai/dsh-settings";
import z from "@deepseek-ai/schemastery";

/** Settings namespace owned by this plugin (lowercase kebab-case). */
const NAMESPACE = settingsNamespace("conversation-theme");

/** Durable settings: the selected background preset. */
const SettingsSchema = z.object({
	preset: z.string().default("pure-black")
});

/**
* Register the settings section when the Host settings service composes.
* @param ctx - host plugin context that may acquire the settings service.
*/
export function apply(ctx) {
	ctx.inject(["settings"], (settingsCtx) => {
		settingsCtx.settings.register(NAMESPACE, SettingsSchema);
	});
}
