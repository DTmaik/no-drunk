"use strict";
const DefaultSettings = {
	enabled: true,
	crystals: "icon", // crystal procs: "icon" (icon stays, message once per proc), "hide" (nothing), "off" (as normal)
	iconTime: 0,
	log: false,      // show the id of every effect on you
	extra: [],       // ids blocked with "nodrunk add"
	allow: []        // built-in ids let through with "nodrunk remove"
};

module.exports = function MigrateSettings(from_ver, to_ver, settings) {
	if (from_ver === undefined || from_ver === null) return Object.assign({}, DefaultSettings, settings);
	if (from_ver === to_ver) return settings;
	const out = Object.assign({}, DefaultSettings);
	for (const k of Object.keys(DefaultSettings)) if (settings && k in settings) out[k] = settings[k];
	if (from_ver < 3) out.crystals = "icon";
	else if (typeof out.crystals === "boolean") out.crystals = out.crystals ? "icon" : "off";
	if (!["icon", "hide", "off"].includes(out.crystals)) out.crystals = "icon";
	return out;
};
