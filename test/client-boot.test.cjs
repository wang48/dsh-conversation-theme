"use strict";
/**
 * dsh-conversation-theme — client-side compatibility test.
 *
 * Simulates the DSH web shell boot flow WITHOUT a browser:
 *   1. the module-loader contract (window.__ModuleLoader__.load registers the
 *      bundle factory);
 *   2. factory materialization with the platform require words the bundle uses
 *      (react/jsx-runtime, @deepseek-ai/dsh-client-runtime/client);
 *   3. the plugin's `apply(ctx)` against fake cordis services whose contracts
 *      mirror the real ones (settingsScope bind/subscribe/getSnapshot/set,
 *      slots inject/register, locale register, effect);
 *   4. the shell's root-scope mount: store.create() → entry.inject(actions)
 *      (exactly how the shell builds the injected face), then rendering the
 *      card component with useStore/t;
 *   5. user interactions: preset button clicks, collapsible header, scheme
 *      switches (MutationObserver), and "official" restore — asserting DOM
 *      projection, scheme filtering, registration order, and settings
 *      persistence.
 *
 * Run with the DSH runtime's Node:
 *   ELECTRON_RUN_AS_NODE=1 /Applications/DSH-Desktop.app/Contents/MacOS/DSH-Desktop \
 *     <plugin-dir>/test/client-boot.test.cjs
 *
 * Exit code 0 = all checks passed.
 */

const fs = require("node:fs");
const path = require("node:path");

const PLUGIN_DIR = path.join(__dirname, "..");
const CLIENT_BUNDLE = path.join(PLUGIN_DIR, "lib", "client.js");
const REACT_DIR = "/Applications/DSH-Desktop.app/Contents/Resources/app.asar.unpacked/node_modules/react";

const PLUGIN_ID = "dsh-conversation-theme";
const NAMESPACE = "conversation-theme";
const LOCALE_NS = "settings.conversation-theme";
const TAG_ID = "dsh-conversation-theme/style.css";

let failures = 0;
const check = (name, cond, detail) => {
	if (cond) console.log("  ok  -", name);
	else {
		failures += 1;
		console.log("  FAIL -", name, detail === void 0 ? "" : `(${detail})`);
	}
};

// ── minimal DOM shim: the only browser surface the plugin touches ──────────
const styleTags = [];
const bodyAttrs = new Map([["data-ds-dark-theme", ""]]); // start in DARK scheme
const rootStyleProps = new Map();
const mutationObservers = [];
class FakeMutationObserver {
	constructor(callback) { this.callback = callback; mutationObservers.push(this); }
	observe() {}
	disconnect() {}
}
function fireMutations() {
	for (const observer of mutationObservers) observer.callback();
}
const documentShim = {
	createElement(tag) {
		return tag === "style" ? { dataset: {}, textContent: "" } : { dataset: {}, style: {} };
	},
	querySelector() {
		return null; // never pre-existing → the plugin injects its style tag
	},
	head: { append(el) { styleTags.push(el); } }
};
const bodyShim = {
	hasAttribute(key) { return bodyAttrs.has(key); },
	setAttribute(key, value) {
		const changed = !bodyAttrs.has(key) || bodyAttrs.get(key) !== value;
		bodyAttrs.set(key, value);
		if (changed) fireMutations();
	},
	removeAttribute(key) {
		const changed = bodyAttrs.delete(key);
		if (changed) fireMutations();
	}
};
global.document = Object.assign(documentShim, {
	body: bodyShim,
	documentElement: { style: { setProperty(key, value) { rootStyleProps.set(key, value); } } }
});
global.window = {};
global.MutationObserver = FakeMutationObserver;

// ── module-loader contract ─────────────────────────────────────────────────
const factories = new Map();
global.window.__ModuleLoader__ = { load: (handoff) => { factories.set(handoff.id, handoff.factory); } };

// ── platform require words ─────────────────────────────────────────────────
const jsxRuntime = require(path.join(REACT_DIR, "jsx-runtime.js"));

/** Faithful mirror of the defineStore contract from dsh-client-runtime/client. */
function createSnapshotStore(init) {
	let state = init;
	const listeners = new Set();
	return {
		getSnapshot: () => state,
		update(fn) {
			const draft = { ...state };
			fn(draft);
			state = draft;
			for (const listener of [...listeners]) listener();
		},
		subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
	};
}
function defineStore(decl) {
	return {
		spec: decl,
		create() {
			const store = createSnapshotStore(decl.init());
			const actions = {};
			for (const key of Object.keys(decl.actions)) {
				const mutate = decl.actions[key];
				actions[key] = (...params) => store.update((draft) => mutate(draft, ...params));
			}
			return { actions, getSnapshot: () => store.getSnapshot(), subscribe: (fn) => store.subscribe(fn), store, clearPersisted() {} };
		}
	};
}

// ── fake settings scope (mirrors SettingsScopeController's surface) ────────
function makeScope() {
	const state = { status: "loading", value: void 0, revision: void 0 };
	const listeners = new Set();
	return {
		getSnapshot: () => state,
		subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
		set(field, value) {
			state.value = { ...(state.value ?? {}), [field]: value };
			state.revision = (state.revision ?? 0) + 1;
			state.status = "ready";
			for (const fn of [...listeners]) fn(state);
		},
		_arrive(value) {
			state.value = value;
			state.revision = (state.revision ?? 0) + 1;
			state.status = "ready";
			for (const fn of [...listeners]) fn(state);
		}
	};
}

// ── load + materialize the bundle under test ───────────────────────────────
const source = fs.readFileSync(CLIENT_BUNDLE, "utf8");
(0, eval)(source);
const factory = factories.get(PLUGIN_ID);
if (factory === void 0) {
	console.error("FATAL: bundle did not register its factory");
	process.exit(1);
}
let unexpectedRequire = null;
const plugin = factory((spec) => {
	if (spec === "react/jsx-runtime") return jsxRuntime;
	if (spec === "@deepseek-ai/dsh-client-runtime/client") return { defineStore };
	unexpectedRequire = spec;
	return {};
});
check("factory exports apply + inject", typeof plugin.apply === "function" && Array.isArray(plugin.inject));
check("no unexpected require words", unexpectedRequire === null, unexpectedRequire);
check("inject lists the three services", JSON.stringify(plugin.inject) === JSON.stringify(["slots", "locale", "settingsScope"]));

// ── fake ctx ───────────────────────────────────────────────────────────────
const injectedBySlot = new Map(); // slotName -> register callback
const regBySlot = new Map();      // slotName -> { options, component }
const regLog = [];                // ordered registration log (registration order)
let localeNs = null;
const scope = makeScope();
const ctx = {
	settingsScope: {
		bind: (spec) => {
			check("bind namespace", spec.namespace === NAMESPACE);
			return scope;
		}
	},
	locale: {
		register: (ns, dicts) => {
			localeNs = ns;
			check("locale dicts complete", Boolean(dicts?.zh && dicts?.en) && Object.keys(dicts.zh).length === Object.keys(dicts.en).length);
			return () => {};
		},
		bind: (ns) => (key) => key
	},
	slots: {
		inject: (slot, cb) => { injectedBySlot.set(slot, cb); return () => {}; },
		register: (options, component) => {
			regBySlot.set(options.name, { options, component });
			regLog.push({ name: options.name, key: options.key, options, component });
			return "entry-id";
		}
	},
	effect: (fn) => { fn(); }
};

(async () => {
// ── apply(): must not throw (regression: store.actions was undefined) ──────
let applyError = null;
try {
	plugin.apply(ctx);
} catch (error) {
	applyError = error;
}
check("apply() does not throw", applyError === null, applyError === null ? void 0 : applyError.message);
check("style tag injected once", styleTags.length === 1 && styleTags[0].dataset?.pluginCss === TAG_ID);
check("style rule gated on data-dsh-pbc", (styleTags[0].textContent ?? "").includes("data-dsh-pbc"));
check("default preset applied (dark scheme → pure black)", bodyAttrs.get("data-dsh-pbc") === "" && rootStyleProps.get("--dsh-pbc-bg") === "#000000");
check("plugin card slot injected", injectedBySlot.has("settings.plugin.item"));
check("locale namespace", localeNs === LOCALE_NS);

// ── settings document arrives ──────────────────────────────────────────────
scope._arrive({ preset: "pure-black" });
check("pure-black keeps override after arrival", bodyAttrs.has("data-dsh-pbc") && rootStyleProps.get("--dsh-pbc-bg") === "#000000");

// ── shell root-scope mount: entry.inject(actions) ─────────────────────────
// The slot declaration fires our inject callback, which defers the actual
// registration by one microtask so the shipped cards register first.
injectedBySlot.get("settings.plugin.item")();
// Simulate ui-settings-plugins' synchronous card registrations in the same task.
for (const key of ["bash-local", "agent-loop", "web-search"]) {
	ctx.slots.register({ name: "settings.plugin.item", key }, () => null);
}
await new Promise((resolve) => setImmediate(resolve)); // let the microtask land
const itemRegs = regLog.filter((r) => r.name === "settings.plugin.item");
check("card registers after shipped cards", itemRegs.length === 4
	&& itemRegs[0].key === "bash-local"
	&& itemRegs[1].key === "agent-loop"
	&& itemRegs[2].key === "web-search"
	&& itemRegs[3].key === NAMESPACE,
	itemRegs.map((r) => r.key).join(","));
const regOptions = regBySlot.get("settings.plugin.item").options;
const cardComponent = regBySlot.get("settings.plugin.item").component;
check("card registration options", Boolean(regOptions)
	&& regOptions.name === "settings.plugin.item"
	&& regOptions.key === NAMESPACE
	&& regOptions.store !== void 0
	&& regOptions.locale === LOCALE_NS
	&& typeof regOptions.inject === "function"
	&& typeof cardComponent === "function");
check("store is a defineStore handle (has create)", typeof regOptions.store.create === "function");

const instance = regOptions.store.create();
const injectedFace = regOptions.inject(instance.actions); // the shell calls s(actions)
check("inject face surface", typeof injectedFace.select === "function" && typeof injectedFace.toggleOpen === "function");
check("inject face has no setCustom (feature removed)", injectedFace.setCustom === void 0);
check("store mirror synced to current preset", instance.getSnapshot().preset === "pure-black");
check("store mirror carries dark scheme", instance.getSnapshot().scheme === "dark");

const useStore = (sel) => sel(instance.getSnapshot());
const t = (key) => key;
const render = () => cardComponent({ t, useStore, ...injectedFace });
let rawTree = null;
let renderError = null;
try {
	rawTree = render();
} catch (error) {
	renderError = error;
}
check("card renders without throwing", renderError === null && rawTree !== null && typeof rawTree === "object", renderError === null ? void 0 : renderError.message);

/** Expand function-type (custom component) elements by rendering them — the
 * test-only analogue of React's reconciliation descent. */
function expand(node) {
	if (node === null || node === void 0) return node;
	if (Array.isArray(node)) return node.map(expand);
	if (typeof node === "object") {
		if (typeof node.type === "function") return expand(node.type(node.props));
		if (node.props?.children !== void 0) return { ...node, props: { ...node.props, children: expand(node.props.children) } };
	}
	return node;
}
let tree = expand(rawTree);

// ── walk the element tree ──────────────────────────────────────────────────
function flattenText(node, parts) {
	if (node === null || node === void 0) return;
	if (typeof node === "string" || typeof node === "number") { parts.push(String(node)); return; }
	if (Array.isArray(node)) { for (const child of node) flattenText(child, parts); return; }
	if (typeof node === "object") flattenText(node.props?.children, parts);
}
function buttonLabel(node) {
	const parts = [];
	flattenText(node.props?.children, parts);
	return parts.join("");
}
function flattenTree(node, out) {
	if (node === null || node === void 0) return;
	if (Array.isArray(node)) { for (const child of node) flattenTree(child, out); return; }
	if (typeof node === "object") {
		if (typeof node.type === "string" && node.type === "button" && typeof node.props?.onClick === "function") out.push(node);
		flattenTree(node.props?.children, out);
	}
}
function collectButtons(node, out) {
	if (node === null || node === void 0) return out;
	if (typeof node === "object" && typeof node.type === "string" && node.type === "button" && typeof node.props?.onClick === "function") out.push(node);
	flattenTree(node.props?.children, out);
	return out;
}
const renderButtons = () => collectButtons(expand(render()), []);
const findButton = (label) => renderButtons().find((b) => buttonLabel(b).includes(label));
const hasButton = (label) => findButton(label) !== void 0;
const clickButton = (label) => {
	const hit = findButton(label);
	check(`button ${label} offered`, hit !== void 0);
	hit?.props.onClick();
};
const clickHeader = () => clickButton("pbc.title");
/** Depth-first descendant search over the element tree. */
function findDescendant(node, predicate, out = []) {
	if (node === null || node === void 0) return out;
	if (predicate(node)) out.push(node);
	if (Array.isArray(node)) {
		for (const child of node) findDescendant(child, predicate, out);
		return out;
	}
	if (typeof node === "object") findDescendant(node.props?.children, predicate, out);
	return out;
}
const hasSvg = (node) => findDescendant(node, (n) => typeof n === "object" && n.type === "svg").length > 0;
const findSwatch = (node) => findDescendant(node, (n) => typeof n === "object" && n.type === "span" && n.props?.style?.background !== void 0)[0];

// ── collapsible card: starts closed, header discloses the control ──────────
check("card starts collapsed", useStore((s) => s.open) === false && renderButtons().length === 1);
clickHeader();
check("card opens on header click", useStore((s) => s.open) === true && renderButtons().length > 1);
clickHeader();
check("card closes again", useStore((s) => s.open) === false && renderButtons().length === 1);
clickHeader();
check("card open again for interaction tests", useStore((s) => s.open) === true);

// ── dark scheme: only dark presets + official, no custom ───────────────────
check("dark scheme offers GitHub Dark", hasButton("pbc.preset.github-dark"));
check("dark scheme offers Pure black", hasButton("pbc.preset.pure-black"));
check("dark scheme offers Official", hasButton("pbc.preset.official"));
check("dark scheme hides light presets", !hasButton("pbc.preset.github-light") && !hasButton("pbc.preset.one-light") && !hasButton("pbc.preset.solarized-light"));
check("custom color feature removed", !hasButton("pbc.preset.custom"));

clickButton("pbc.preset.github-dark");
check("click GitHub Dark → scope persisted", scope.getSnapshot().value.preset === "github-dark");
check("click GitHub Dark → bg #0d1117", rootStyleProps.get("--dsh-pbc-bg") === "#0d1117" && bodyAttrs.has("data-dsh-pbc"));
check("click GitHub Dark → store mirror", instance.getSnapshot().preset === "github-dark");
tree = expand(render());
check("re-render reflects new preset", useStore((s) => s.preset) === "github-dark");

// ── selected state is unmistakable: brand border + ring + full swatch ──────
const selBtn = findButton("pbc.preset.github-dark");
const offBtn = findButton("pbc.preset.official");
check("selected cube uses brand border", selBtn.props.style.borderColor === "var(--dsw-alias-brand-primary)");
check("selected cube paints a brand ring (no layout delta)", (selBtn.props.style.boxShadow ?? "").includes("var(--dsw-alias-brand-primary)"));
check("selected cube keeps 1px border (no geometry change)", selBtn.props.style.borderWidth === void 0 && selBtn.props.style.padding === "8px 14px");
check("selected swatch full opacity", findSwatch(selBtn)?.props.style.opacity === 1);
check("selected label full brightness", selBtn.props.style.color === "var(--dsw-alias-label-primary)");
check("unselected cube uses hairline border, no ring", (offBtn.props.style.border ?? "").includes("var(--dsw-alias-border-l2-darkmode-thin)") && offBtn.props.style.boxShadow === void 0);
check("unselected label dimmed", offBtn.props.style.color === "var(--dsw-alias-label-secondary)");
check("unselected swatch muted", findSwatch(offBtn)?.props.style.opacity === 0.35);
check("no swatch transition (no lingering mid-brightness)", findSwatch(offBtn)?.props.style.transition === void 0);
check("no per-state icon in cubes", !hasSvg(selBtn) && !hasSvg(offBtn));

clickButton("pbc.preset.official");
check("click Official → scope persisted", scope.getSnapshot().value.preset === "official");
check("click Official → override removed", !bodyAttrs.has("data-dsh-pbc"));

// ── rapid switching: no stale highlight (regression: double-writer snap-back)
clickButton("pbc.preset.github-dark");
clickButton("pbc.preset.official");
check("rapid switch settles on the last selection", instance.getSnapshot().preset === "official" && scope.getSnapshot().value.preset === "official");
check("previous highlight cleared after switch", findButton("pbc.preset.github-dark").props.style.borderColor !== "var(--dsw-alias-brand-primary)"
	&& findButton("pbc.preset.official").props.style.borderColor === "var(--dsw-alias-brand-primary)");

// ── scheme switch: presenter removes the dark attribute → observer fires ───
bodyShim.removeAttribute("data-ds-dark-theme");
check("scheme switch → store scheme light", instance.getSnapshot().scheme === "light");
check("light scheme hides dark presets", !hasButton("pbc.preset.github-dark") && !hasButton("pbc.preset.pure-black"));
check("light scheme offers light presets", hasButton("pbc.preset.github-light") && hasButton("pbc.preset.one-light"));
check("light scheme auto-corrects dark preset → official (no override)", !bodyAttrs.has("data-dsh-pbc"));
check("light scheme effective preset is official", instance.getSnapshot().preset === "official");

clickButton("pbc.preset.github-light");
check("light scheme accepts light preset", scope.getSnapshot().value.preset === "github-light");
check("light preset applied", rootStyleProps.get("--dsh-pbc-bg") === "#ffffff" && bodyAttrs.has("data-dsh-pbc"));

// ── switch back to dark: auto-correct to pure black ────────────────────────
bodyShim.setAttribute("data-ds-dark-theme", "");
check("back to dark → effective preset pure black", instance.getSnapshot().preset === "pure-black");
check("back to dark → applied #000000", rootStyleProps.get("--dsh-pbc-bg") === "#000000" && bodyAttrs.has("data-dsh-pbc"));

// ── summary ────────────────────────────────────────────────────────────────
console.log(failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
})().catch((error) => {
	console.error("HARNESS CRASH", error);
	process.exit(1);
});
