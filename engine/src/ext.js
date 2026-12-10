// Hooks for new engine features (grass, water, post-processing, quality presets) so they live in their own modules.
export const ext = { _core: null, mods: [], add(m) { this.mods.push(m); return m; } };
