export type GamepadProvider = {
  getGamepads?: () => ArrayLike<Gamepad | null>;
};

export function getFirstAvailableGamepad(provider: GamepadProvider) {
  try {
    const pads = provider.getGamepads?.();
    if (!pads) return null;
    for (let index = 0; index < pads.length; index += 1) {
      const pad = pads[index];
      if (pad) return pad;
    }
  } catch {
    // Browsers can deny Gamepad API access in restricted or embedded contexts.
  }
  return null;
}
