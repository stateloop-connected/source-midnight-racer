import { idleInput, type DriveInput } from "../physics/VehiclePhysics";

export type Action = keyof DriveInput | "pause" | "mute" | "restart";
export const DEFAULT_KEYS: Record<Action, string[]> = {
  throttle: ["KeyW", "ArrowUp"],
  brake: ["KeyS", "ArrowDown"],
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  drift: ["Space"],
  nitro: ["ShiftLeft", "ShiftRight"],
  pause: ["Escape"],
  mute: ["KeyM"],
  restart: ["KeyR"],
};

export class InputManager {
  keys = DEFAULT_KEYS;
  active = false;
  auto = false;
  private readonly pressed = new Set<string>();
  private readonly pointers = new Map<number, keyof DriveInput>();

  constructor(onCommand: (action: Action) => void, onBlur: () => void) {
    window.addEventListener("keydown", (event) => {
      if (
        !this.active ||
        (event.target instanceof HTMLElement &&
          /INPUT|SELECT|TEXTAREA/.test(event.target.tagName))
      )
        return;
      const action = (Object.keys(this.keys) as Action[]).find((name) =>
        this.keys[name].includes(event.code),
      );
      if (!action) return;
      event.preventDefault();
      if (action === "pause" || action === "mute" || action === "restart") {
        if (!event.repeat) onCommand(action);
      } else this.pressed.add(event.code);
    });
    window.addEventListener("keyup", (event) =>
      this.pressed.delete(event.code),
    );
    window.addEventListener("blur", () => {
      this.clear();
      onBlur();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.clear();
        onBlur();
      }
    });
  }

  bind(element: HTMLButtonElement, action: keyof DriveInput): void {
    element.addEventListener("pointerdown", (event) => {
      if (!this.active || event.button !== 0) return;
      event.preventDefault();
      // Trusted pointers are captured so sliding outside still delivers pointerup.
      if (event.isTrusted) element.setPointerCapture(event.pointerId);
      this.pointers.set(event.pointerId, action);
      element.dataset.held = "true";
    });
    const release = (event: PointerEvent) => {
      this.pointers.delete(event.pointerId);
      if (![...this.pointers.values()].includes(action))
        delete element.dataset.held;
    };
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      element.addEventListener(type, release as EventListener);
    }
  }

  clear(): void {
    this.pressed.clear();
    this.pointers.clear();
    document
      .querySelectorAll("[data-held]")
      .forEach((element) => element.removeAttribute("data-held"));
  }

  state(): DriveInput {
    const state = idleInput();
    if (!this.active) return state;
    for (const action of Object.keys(state) as (keyof DriveInput)[]) {
      state[action] = this.keys[action].some((code) => this.pressed.has(code));
    }
    for (const action of this.pointers.values()) state[action] = true;
    if (this.auto && !state.brake) state.throttle = true;
    return state;
  }
}
