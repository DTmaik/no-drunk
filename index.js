"use strict";
// No Drunk: hides annoying screen effects (drunk, blind, darkness, flash).
// Only the icon and the screen effect are hidden, the buff itself still works.

const DRUNK = {
	48732: "Brain Freeze", 48733: "Summer Wine", 48734: "Tipsy", 48735: "Intoxicated", 48736: "Inebriated",
	48737: "Drunk", 48738: "Wasted", 48739: "Passed Out",
	70234: "Freeholds Root Beer", 70235: "Shevranberry Wine", 70236: "Sky Lotus Drink",
	70237: "Lein's Dark Root Beer", 70238: "Digory's Honey Moongourd Drink",
	811061: "Stale Invisibility Potion",
	70254: "Lein's Dark Root Beer", 70465: "Drink"
};
// blind / dark / flash: only the picture, no mechanic you need to see
const SCREEN = {
	4850: "Sneaky", 776021: "Flash Blindness",
	47660800: "Darkness", 47660900: "White Flash", 47661000: "Deep Darkness", 47662300: "Darkness I",
	99006000: "Flash Grenade", 99007200: "Flash Grenade", 999001011: "Blindfolded",
	905434: "Giant turtle gas: dizzy screen", 905435: "Giant turtle: dizzy screen off",
	905411: "Push back: screen effect", 905412: "Pull in: screen effect", 905415: "Water current: screen effect",
	905656: "Valona: screen (demon)", 905657: "Valona: screen (sun)", 975657: "Valona: screen",
	44300084: "Caterpillar king: darkness", 44300093: "Caterpillar king: darkness (time attack, off)", 44300094: "Caterpillar king: darkness (time attack)",
	776028: "Pirate ship: darkness", 776029: "Pirate ship: darkness off"
};
// also a screen effect, but a boss mechanic or a real debuff: not blocked (nodrunk add <id> blocks it anyway)
const MECHANIC = {
	476806: "Nexus Implosion!", 477007: "Parasitic Bite", 777007: "Parasitic Bite", 477008: "Shaken Off",
	477014: "System Seizure", 777014: "System Seizure", 47700800: "Parasite", 77700800: "Parasite",
	776017: "Power of Darkness", 821101: "Mercy Killing", 44300031: "Dizzying Slam",
	45000011: "Beetle Dust", 45000012: "Shed Dust", 91600006: "Darkan"
};
const CRYSTALS = {};
const TIER = ["I", "II", "III", "IV", "V", "VI", "VII"];
const range = (from, n, label) => { for (let i = 0; i < n; i++) CRYSTALS[from + i] = `${label} ${TIER[i]}`; };
range(10300, 7, "Forcefulness"); range(10310, 7, "Forcefulness"); range(10320, 6, "Forcefulness");
range(11000, 7, "Infusion"); range(11010, 7, "Infusion"); range(11020, 6, "Infusion");
Object.assign(CRYSTALS, { 12090: "Forcefulness VII (Dyad)", 12130: "Infusion VII (Dyad weapon)", 12001: "Infusion VII (Glisteningly armor)",
	10906: "Infusion VII", 10916: "Infusion VII", 12003: "Infusion VII", 12120: "Infusion VII" });

const KNOWN = Object.assign({}, MECHANIC, DRUNK, SCREEN);

exports.NetworkMod = function NoDrunk(mod) {
	const cfg = mod.settings;
	const say = text => mod.command.message(`<font color="#FFFFFF">${text}</font>`);
	const X64 = (mod.majorPatchVersion || 0) >= 100;
	const V = X64 ? { begin: 5, refresh: 2 } : { begin: 3, refresh: 1 };
	const name = id => KNOWN[id] || CRYSTALS[id] || "";

	const crystalOn = new Set(); // "target_id" of crystal buffs passed in icon mode (their refreshes are dropped)
	const FOREVER = 2147483647;  // "max": longest time the packet can hold (the icon shows "24 days")
	const iconMs = () => (cfg.iconTime === "max" ? FOREVER : Math.round(Number(cfg.iconTime) * 1000));
	const iconTime = () => (X64 ? BigInt(iconMs()) : iconMs());

	const blocked = id => {
		if (cfg.allow.includes(id)) return false;
		return id in DRUNK || id in SCREEN || cfg.extra.includes(id);
	};

	// effects passed through while the mod was off (or before "add"): ended at once when blocked later
	const active = new Map(); // "target_id" -> { target, id }
	const key = e => `${e.target}_${e.id}`;
	const watched = id => id in KNOWN || cfg.extra.includes(id);

	mod.hook("S_ABNORMALITY_BEGIN", V.begin, e => {
		if (cfg.log && mod.game.me.is(e.target)) {
			const n = name(e.id), b = cfg.enabled && blocked(e.id);
			say(`${e.id}${n ? ` ${n}` : ""} (${Math.round(Number(e.duration) / 1000)} s)${b ? " - blocked" : e.id in MECHANIC ? " - screen effect, not blocked (nodrunk add " + e.id + ")" : ""}`);
		}
		if (cfg.enabled && blocked(e.id)) return false;
		if (cfg.enabled && e.id in CRYSTALS && cfg.crystals !== "off") {
			if (cfg.crystals === "hide") return false;
			crystalOn.add(key(e));
			e.duration = iconTime();
			return true;
		}
		if (watched(e.id)) active.set(key(e), { target: e.target, id: e.id });
	});

	mod.hook("S_ABNORMALITY_REFRESH", V.refresh, e => {
		if (!cfg.enabled) return;
		if (blocked(e.id) && !active.has(key(e))) return false;
		if (e.id in CRYSTALS && (cfg.crystals === "hide" || crystalOn.has(key(e)))) return false;
	});

	mod.hook("S_ABNORMALITY_END", 1, e => { active.delete(key(e)); crystalOn.delete(key(e)); });
	const clear = () => { active.clear(); crystalOn.clear(); };
	mod.hook("S_LOAD_TOPO", 3, clear);
	mod.game.on("leave_game", clear);

	function endBlocked() { // remove effects that are already on the screen
		if (!cfg.enabled) return 0;
		let n = 0;
		for (const [k, a] of active) {
			if (!blocked(a.id)) continue;
			mod.send("S_ABNORMALITY_END", 1, { target: a.target, id: a.id });
			active.delete(k); n++;
		}
		return n;
	}

	// ---------- command ----------
	const onOff = v => (v ? "ON" : "OFF");
	const CRYSTAL_TEXT = {
		icon: "icon stays (no timer), message only once per new proc",
		hide: "hidden (no icon, no message)",
		off: "shown as normal (message on every crit)"
	};
	const ids = list => list.map(id => `${id}${name(id) ? ` (${name(id)})` : ""}`).join(", ");
	mod.command.add(["nodrunk", "norm"], (sub, arg, arg2) => {
		sub = (sub || "").toLowerCase();
		const id = Number(arg);
		const goodId = Number.isInteger(id) && id > 0;
		if (sub === "" || sub === "on" || sub === "off") {
			cfg.enabled = sub === "on" ? true : sub === "off" ? false : !cfg.enabled;
			mod.saveSettings();
			const n = endBlocked();
			return say(`${cfg.enabled ? "ON (screen effects blocked)" : "OFF"}${n ? `, ${n} effect(s) removed` : ""}`);
		}
		if (sub === "crystals") {
			if (arg === "time") {
				const t = (arg2 || "").toLowerCase(), n = Number(t);
				if (t === "max") cfg.iconTime = "max";
				else if (t !== "" && Number.isFinite(n) && n >= 0 && n <= 86400) cfg.iconTime = n;
				else return say(`nodrunk crystals time &lt;0 | seconds | max&gt; - time shown on the crystal icon, 0 = no timer (now: ${cfg.iconTime})`);
				mod.saveSettings();
				return say(`Crystal icon time: ${cfg.iconTime === "max" ? "max (shows 24 days)" : cfg.iconTime === 0 ? "0 (no timer)" : `${cfg.iconTime} s`} - from the next new proc`);
			}
			const modes = ["icon", "hide", "off"];
			cfg.crystals = modes.includes(arg) ? arg : modes[(modes.indexOf(cfg.crystals) + 1) % modes.length];
			mod.saveSettings();
			return say(`Crystal procs (Glistening / Forceful): ${CRYSTAL_TEXT[cfg.crystals]}`);
		}
		if (sub === "log") {
			cfg.log = !cfg.log; mod.saveSettings();
			return say(`Log of the effects on you: ${onOff(cfg.log)}${cfg.log ? " (shows the id of every new effect)" : ""}`);
		}
		if (sub === "add") {
			if (!goodId) return say("nodrunk add &lt;id&gt; (the id from nodrunk log)");
			cfg.allow = cfg.allow.filter(x => x !== id);
			if (!(id in DRUNK || id in SCREEN) && !cfg.extra.includes(id)) cfg.extra.push(id);
			mod.saveSettings();
			const n = endBlocked();
			return say(`Blocked: ${ids([id])}${n ? " (removed now)" : ""}`);
		}
		if (sub === "remove" || sub === "rm" || sub === "del") {
			if (!goodId) return say("nodrunk remove &lt;id&gt;");
			if (cfg.extra.includes(id)) cfg.extra = cfg.extra.filter(x => x !== id);
			else if ((id in DRUNK || id in SCREEN) && !cfg.allow.includes(id)) cfg.allow.push(id);
			else return say(`${id} is not blocked.`);
			mod.saveSettings();
			return say(`Not blocked any more: ${ids([id])} (from the next time it comes)`);
		}
		if (sub === "list") {
			const base = id => !cfg.allow.includes(Number(id));
			say(`Drinks: ${ids(Object.keys(DRUNK).map(Number).filter(base))}`);
			say(`Screen: ${ids(Object.keys(SCREEN).map(Number).filter(base))}`);
			if (cfg.extra.length) say(`Added by you: ${ids(cfg.extra)}`);
			if (cfg.allow.length) say(`Let through by you: ${ids(cfg.allow)}`);
			return say(`Crystals: ${CRYSTAL_TEXT[cfg.crystals]}`);
		}
		[
			`nodrunk - on/off (${onOff(cfg.enabled)}), also "norm"`,
			`nodrunk crystals [icon|hide|off] - Glistening / Forceful crystal procs, now: ${cfg.crystals}`,
			`nodrunk crystals time &lt;0|s|max&gt; - time shown on the crystal icon in icon mode (now: ${cfg.iconTime})`,
			`nodrunk log - show the id of every effect on you (${onOff(cfg.log)})`,
			"nodrunk add &lt;id&gt; / nodrunk remove &lt;id&gt; - block one more / let one through",
			"nodrunk list - what is blocked"
		].forEach(say);
	});

	this.destructor = () => { mod.command.remove(["nodrunk", "norm"]); };
};
