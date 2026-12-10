// Graphics presets and hardware detection.
// Levels used everywhere in the engine: -1 Ultra, 0 High, 1 Medium, 2 Low (3 = emergency, set only by the frame-rate governor).
// The game's graphics setting maps onto these (see QUALITY_LEVEL); 'Auto' starts at the detected level and steps down if frames get slow.
export const PRESETS = { ultra: -1, high: 0, medium: 1, low: 2 };
// game setting value (S.quality) -> engine level; 0 = Auto (null here), 2 = Classic (engine not used)
export const QUALITY_LEVEL = { 1: -1, 5: 0, 4: 1, 3: 2 };
export const LEVEL_NAME = { '-1': 'Ultra', 0: 'High', 1: 'Medium', 2: 'Low', 3: 'Low' };

export function detectTier(renderer, mobile) {
  let gpu = '';
  try {
    const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
  } catch (e) { }
  let level;
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) level = 2;
  else if (/rtx|gtx|quadro|radeon (rx|pro)|geforce|apple m\d|arc a\d/i.test(gpu)) level = 0;   // dedicated or Apple-silicon GPU
  else if (/intel|iris|uhd|radeon\(tm\) graphics|radeon graphics|vega/i.test(gpu)) level = 1;  // laptop integrated graphics
  else if (/apple gpu/i.test(gpu)) level = 1;                                                // iPhone / iPad
  else if (/mali|adreno|powervr|xclipse/i.test(gpu)) level = 2;                              // Android phones
  else level = 1;
  if (mobile) level = Math.max(level, 1);
  const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 8;
  if (cores <= 2 || mem <= 2) level = Math.max(level, 2); else if (cores <= 4 || mem <= 4) level = Math.max(level, 1);
  return { level, gpu, name: LEVEL_NAME[level] };
}
