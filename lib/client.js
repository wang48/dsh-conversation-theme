// Browser half of dsh-conversation-theme.
//
// Registers with the client module system exactly like the shipped client
// bundles do (`window.__ModuleLoader__.load`). The factory:
//   1. injects one <style> tag whose rule only applies while the body carries
//      `data-dsh-pbc` (set by this plugin), driven by the CSS variable
//      `--dsh-pbc-bg` — so the color switches live without touching the DOM
//      structure;
//   2. exports `apply`, which binds the `conversation-theme` settings
//      namespace (registered by the host half), projects the chosen preset
//      onto the document, and registers a collapsible configuration CARD in
//      Settings → Plugins → 插件配置 (the `settings.plugin.item` slot keyed by
//      the namespace), ordered below the shipped plugin cards.
//
// Preset rules:
//   - dark scheme (body[data-ds-dark-theme]) offers only dark presets,
//     light scheme only light presets — mixing schemes would make the label
//     color (near-white in dark / near-black in light) unreadable;
//   - "official" (no override) is available in both schemes;
//   - on a scheme switch the effective preset auto-corrects to the scheme's
//     default (dark → pure-black, light → official) without rewriting the
//     stored settings.

window.__ModuleLoader__.load({
	id: "dsh-conversation-theme",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

		const { jsx, jsxs } = require("react/jsx-runtime");
		const { defineStore } = require("@deepseek-ai/dsh-client-runtime/client");

		const NAMESPACE = "conversation-theme";
		const LOCALE_NS = "settings.conversation-theme";

		/** Preset table: id → color (null = no swatch / no override). */
		const PRESETS = [
			{ id: "official", color: null },
			{ id: "pure-black", color: "#000000" },
			{ id: "vscode-dark", color: "#1e1e1e" },
			{ id: "github-dark", color: "#0d1117" },
			{ id: "one-dark", color: "#282c34" },
			{ id: "dracula", color: "#282a36" },
			{ id: "nord", color: "#2e3440" },
			{ id: "gruvbox-dark", color: "#282828" },
			{ id: "carbon", color: "#161616" },
			{ id: "github-light", color: "#ffffff" },
			{ id: "one-light", color: "#fafafa" },
			{ id: "quiet-light", color: "#f5f5f5" },
			{ id: "solarized-light", color: "#fdf6e3" }
		];

		/** Presets reserved for the dark scheme. */
		const DARK_ONLY = new Set(["pure-black", "vscode-dark", "github-dark", "one-dark", "dracula", "nord", "gruvbox-dark", "carbon"]);
		/** Presets reserved for the light scheme. */
		const LIGHT_ONLY = new Set(["github-light", "one-light", "quiet-light", "solarized-light"]);
		/** Effective preset when the stored one is invalid for the current scheme. */
		const SCHEME_DEFAULT = { dark: "pure-black", light: "official" };

		// The rule is inert without `data-dsh-pbc`, so "official" (no override)
		// simply removes the attribute. The conversation columns are matched by
		// the installed layout's CSS-module hashes plus [class$=...] fallbacks.
		const css = [
			"/* dsh-conversation-theme: configurable right-side surface color */",
			"body[data-dsh-pbc] .pI_x6G_centerCol,",
			"body[data-dsh-pbc] .pI_x6G_detailsCol,",
			"body[data-dsh-pbc] [class$='_centerCol'],",
			"body[data-dsh-pbc] [class$='_detailsCol'] {",
			"  background-color: var(--dsh-pbc-bg, #000);",
			"  --dsw-alias-bg-base: var(--dsh-pbc-bg, #000);",
			"}"
		].join("\n");

		const tagId = "dsh-conversation-theme/style.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-conversation-theme";
			tag.dataset.pluginCss = tagId;
			tag.textContent = css;
			document.head.append(tag);
		}

		/** Current color scheme, mirroring the theme presenter's body attribute. */
		function currentScheme() {
			if (typeof document === "undefined" || document.body === null) return "light";
			return document.body.hasAttribute("data-ds-dark-theme") ? "dark" : "light";
		}

		/** Whether a preset id is offered under the given scheme. */
		function presetAllowed(id, scheme) {
			if (id === "official") return true;
			return scheme === "dark" ? DARK_ONLY.has(id) : LIGHT_ONLY.has(id);
		}

		/** Resolve a settings section to an override color, or null for "no override". */
		function resolveColor(section, scheme) {
			const value = section ?? { preset: "pure-black" };
			if (!presetAllowed(value.preset, scheme)) return null;
			const preset = PRESETS.find((p) => p.id === value.preset);
			if (preset === void 0 || preset.color === null) return null;
			return preset.color;
		}

		/** Project the current setting onto the document (idempotent). */
		function applyPreset(section, scheme) {
			const body = document.body;
			if (body === null) return;
			const color = resolveColor(section, scheme);
			if (color === null) {
				body.removeAttribute("data-dsh-pbc");
				return;
			}
			body.setAttribute("data-dsh-pbc", "");
			document.documentElement.style.setProperty("--dsh-pbc-bg", color);
		}

		// ---- plugin configuration card (Settings → Plugins → 插件配置) ----

		/** Card store: mirror of the settings section + the live scheme + local UI state. */
		function createStore() {
			return defineStore({
				init: () => ({ preset: "pure-black", scheme: currentScheme(), open: false }),
				actions: {
					sync: (d, value) => {
						d.preset = value.preset;
						d.scheme = value.scheme;
					},
					setOpen: (d, open) => {
						d.open = open;
					}
				}
			});
		}

		/** Simplified Chinese dictionary (key-set source of truth). */
		const zh = {
			"pbc.title": "对话区背景",
			"pbc.description": "对话区与详情列的背景色预设。",
			"pbc.preset.official": "官方默认",
			"pbc.preset.pure-black": "纯黑",
			"pbc.preset.vscode-dark": "VSCode 深色",
			"pbc.preset.github-dark": "GitHub 深色",
			"pbc.preset.one-dark": "One Dark",
			"pbc.preset.dracula": "Dracula",
			"pbc.preset.nord": "Nord",
			"pbc.preset.gruvbox-dark": "Gruvbox",
			"pbc.preset.carbon": "Carbon",
			"pbc.preset.github-light": "GitHub 浅色",
			"pbc.preset.one-light": "One Light",
			"pbc.preset.quiet-light": "Quiet Light",
			"pbc.preset.solarized-light": "Solarized 浅色",
			"pbc.collapse": "收起",
			"pbc.expand": "展开"
		};

		/** English dictionary, checked complete against the zh key set. */
		const en = {
			"pbc.title": "Conversation background",
			"pbc.description": "Background preset for the conversation and details columns.",
			"pbc.preset.official": "Official default",
			"pbc.preset.pure-black": "Pure black",
			"pbc.preset.vscode-dark": "VSCode Dark",
			"pbc.preset.github-dark": "GitHub Dark",
			"pbc.preset.one-dark": "One Dark",
			"pbc.preset.dracula": "Dracula",
			"pbc.preset.nord": "Nord",
			"pbc.preset.gruvbox-dark": "Gruvbox",
			"pbc.preset.carbon": "Carbon",
			"pbc.preset.github-light": "GitHub Light",
			"pbc.preset.one-light": "One Light",
			"pbc.preset.quiet-light": "Quiet Light",
			"pbc.preset.solarized-light": "Solarized Light",
			"pbc.collapse": "Collapse",
			"pbc.expand": "Expand"
		};

		const cardStyle = {
			card: {
				listStyle: "none",
				border: "1px solid var(--dsw-alias-border-l2)",
				background: "var(--dsw-alias-bg-layer-3)",
				borderRadius: "12px",
				transition: "border-color .16s, background .16s"
			},
			cardOpen: {
				background: "var(--dsw-alias-bg-layer-2)",
				borderColor: "var(--dsw-alias-label-dimmed)"
			},
			header: {
				appearance: "none",
				width: "100%",
				font: "inherit",
				color: "inherit",
				textAlign: "left",
				cursor: "pointer",
				background: "0 0",
				border: "0",
				borderRadius: "12px",
				alignItems: "center",
				gap: "12px",
				padding: "14px 16px",
				display: "flex"
			},
			headText: {
				flexDirection: "column",
				flex: "1",
				gap: "4px",
				minWidth: "0",
				display: "flex"
			},
			name: {
				color: "var(--dsw-alias-label-primary)",
				fontSize: "15px",
				fontWeight: 600,
				lineHeight: "1.4"
			},
			description: {
				color: "var(--dsw-alias-label-tertiary)",
				fontSize: "13px",
				lineHeight: "1.5",
				whiteSpace: "nowrap",
				overflow: "hidden",
				textOverflow: "ellipsis"
			},
			chevron: {
				color: "var(--dsw-alias-label-tertiary)",
				flex: "none",
				transition: "transform .16s"
			},
			chevronOpen: {
				transform: "rotate(180deg)"
			},
			body: {
				borderTop: "1px solid var(--dsw-alias-border-l2)",
				margin: "0 16px",
				padding: "12px 0 8px"
			},
			control: {
				flexDirection: "column",
				gap: "10px",
				display: "flex"
			},
			title: {
				color: "var(--dsw-alias-label-primary)",
				fontSize: "14px",
				lineHeight: "22px"
			},
			cubeRow: {
				flexWrap: "wrap",
				alignItems: "stretch",
				gap: "8px",
				display: "flex"
			},
			cube: {
				boxSizing: "border-box",
				border: "1px solid var(--dsw-alias-border-l2-darkmode-thin)",
				font: "inherit",
				color: "var(--dsw-alias-label-secondary)",
				cursor: "pointer",
				background: "0 0",
				borderRadius: "14px",
				flexDirection: "row",
				justifyContent: "center",
				alignItems: "center",
				gap: "6px",
				padding: "8px 14px",
				fontSize: "13px",
				lineHeight: "20px",
				display: "flex"
			},
			cubeSelected: {
				color: "var(--dsw-alias-label-primary)",
				background: "var(--dsw-alias-interactive-bg-hover)",
				borderColor: "var(--dsw-alias-brand-primary)",
				// Paint-only ring: zero layout delta (border stays 1px, padding
				// unchanged), so selecting can never shift or reflow the row.
				boxShadow: "0 0 0 1px var(--dsw-alias-brand-primary)"
			},
			swatch: {
				boxSizing: "border-box",
				width: "14px",
				height: "14px",
				borderRadius: "4px",
				border: "1px solid var(--dsw-alias-border-l2)",
				flex: "none",
				display: "inline-block"
			},
			/** Opacity of a color swatch on an UNSELECTED cube (selected pops). */
			swatchMuted: 0.35
		};

		/**
		* The shared control: title + one cube per preset offered by the current
		* scheme. The selected cube is unmistakable: brand-colored border plus a
		* paint-only box-shadow ring and a tinted background — zero layout delta,
		* so selecting never shifts or reflows the row; unselected swatches are
		* muted. No per-state icon (appearing icons would change button width).
		* @param props - composed slot props ({ t, useStore } + injected face).
		* @returns the control element tree.
		*/
		function ConversationBackgroundControl({ t, useStore, select }) {
			const preset = useStore((s) => s.preset);
			const scheme = useStore((s) => s.scheme);
			const offered = PRESETS.filter((p) => presetAllowed(p.id, scheme));
			return jsxs("div", {
				style: cardStyle.control,
				children: [
					jsx("div", { style: cardStyle.title, children: t("pbc.title") }),
					jsx("div", {
						style: cardStyle.cubeRow,
						children: offered.map(({ id, color }) => {
							const selected = preset === id;
							const swatch = color === null
								? jsx("span", {
									style: {
										...cardStyle.swatch,
										borderStyle: "dashed",
										background: "transparent",
										opacity: selected ? 1 : cardStyle.swatchMuted
									}
								})
								: jsx("span", {
									style: {
										...cardStyle.swatch,
										background: color,
										opacity: selected ? 1 : cardStyle.swatchMuted
									}
								});
							return jsxs("button", {
								type: "button",
								"aria-pressed": selected,
								style: { ...cardStyle.cube, ...selected ? cardStyle.cubeSelected : {} },
								onClick: () => {
									select(id);
								},
								children: [swatch, t("pbc.preset." + id)]
							}, id);
						})
					})
				]
			});
		}

		/**
		* Plugin configuration card rendered inside Settings → Plugins → 插件配置
		* (the `settings.plugin.item` slot, keyed by this plugin's namespace).
		* Collapsible like the shipped plugin cards: the header discloses the
		* control; the open state is card-local UI state (store, not settings).
		*/
		function ConversationBackgroundCard(props) {
			const { t, useStore, toggleOpen } = props;
			const open = useStore((s) => s.open);
			return jsxs("li", {
				style: { ...cardStyle.card, ...open ? cardStyle.cardOpen : {} },
				children: [
					jsxs("button", {
						type: "button",
						style: cardStyle.header,
						"aria-expanded": open,
						"aria-label": t(open ? "pbc.collapse" : "pbc.expand"),
						onClick: () => {
							toggleOpen(open);
						},
						children: [
							jsxs("span", {
								style: cardStyle.headText,
								children: [
									jsx("span", { style: cardStyle.name, children: t("pbc.title") }),
									jsx("span", { style: cardStyle.description, children: t("pbc.description") })
								]
							}),
							jsx("svg", {
								width: 14,
								height: 14,
								viewBox: "0 0 16 16",
								"aria-hidden": true,
								style: { ...cardStyle.chevron, ...open ? cardStyle.chevronOpen : {} },
								children: jsx("path", {
									d: "M4 6l4 4 4-4",
									fill: "none",
									stroke: "currentColor",
									strokeWidth: 1.5,
									strokeLinecap: "round",
									strokeLinejoin: "round"
								})
							})
						]
					}),
					open ? jsx("div", {
						style: cardStyle.body,
						children: jsx(ConversationBackgroundControl, props)
					}) : null
				]
			});
		}

		/** Required client services. */
		const inject = ["slots", "locale", "settingsScope"];

		/**
		* Client plugin body: adopt the settings namespace, project it onto the
		* document, watch the theme scheme, and register the plugin
		* configuration card.
		*
		* The store is a defineStore HANDLE — the real instance (with its
		* `actions`) is created by the slot framework when the card mounts, and
		* handed to the entry's `inject` face. All store writes therefore go
		* through that instance; until the card mounts (`mirror === null`) the
		* DOM projection still runs from the settings scope alone.
		* @param ctx - client cordis context.
		*/
		function apply(ctx) {
			const scope = ctx.settingsScope.bind({ namespace: NAMESPACE });
			const store = createStore();
			let mirror = null;
			const sync = (snapshot) => {
				const scheme = currentScheme();
				const value = snapshot.value ?? { preset: "pure-black" };
				const preset = presetAllowed(value.preset, scheme) ? value.preset : SCHEME_DEFAULT[scheme];
				mirror?.sync({ preset, scheme });
				applyPreset({ ...value, preset }, scheme);
			};
			ctx.effect(() => {
				const off = scope.subscribe(sync);
				sync(scope.getSnapshot());
				return off;
			}, "dsh-conversation-theme: settings adoption");
			ctx.effect(() => {
				if (typeof MutationObserver === "undefined" || typeof document === "undefined" || document.body === null) return;
				const observer = new MutationObserver(() => sync(scope.getSnapshot()));
				observer.observe(document.body, { attributes: true, attributeFilter: ["data-ds-dark-theme"] });
				return () => {
					observer.disconnect();
				};
			}, "dsh-conversation-theme: theme scheme observer");
			const injected = (actions) => {
				mirror = actions;
				sync(scope.getSnapshot());
				return {
					select: (id) => {
						if (!presetAllowed(id, currentScheme())) return;
						// Single-writer rule: the store's preset is written ONLY by
						// the scope→sync mirror, never optimistically here. An
						// optimistic write plus the async scope round-trip made the
						// mirror overwrite a newer selection with a stale one
						// (highlight snapped back to the previous preset on rapid
						// clicks / failed writes). The scope write round-trip is
						// loopback-fast, so the highlight follows it imperceptibly.
						scope.set("preset", id);
					},
					toggleOpen: (current) => {
						actions.setOpen(!current);
					}
				};
			};
			ctx.effect(() => ctx.locale.register(LOCALE_NS, { zh, en }), "dsh-conversation-theme: card dictionaries");
			ctx.slots.inject("settings.plugin.item", () => {
				// The 插件配置 tab dispatches cards in REGISTRATION order. The
				// shipped cards (Bash/AgentLoop/WebSearch) register synchronously
				// when ui-settings-plugins declares the slot — which happens AFTER
				// this plugin's own inject fires (this entry activates earlier).
				// Deferring one microtask puts this card below the shipped ones.
				const register = () => ctx.slots.register({
					name: "settings.plugin.item",
					key: NAMESPACE,
					store,
					locale: LOCALE_NS,
					inject: injected
				}, ConversationBackgroundCard);
				if (typeof queueMicrotask === "function") queueMicrotask(register);
				else setTimeout(register, 0);
			});
		}

		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});
