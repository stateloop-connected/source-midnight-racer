import { App } from "./ui/App";
import "./styles/main.css";

new App(
  document.querySelector<HTMLElement>("#ui")!,
  document.querySelector<HTMLCanvasElement>("#road")!,
);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener(
    "load",
    () => {
      const worker = new URL(
        import.meta.env.BASE_URL + "sw.js",
        document.baseURI,
      );
      void navigator.serviceWorker.register(worker).catch(() => {
        // Racing is still available on hosts where service workers are disabled.
      });
    },
    { once: true },
  );
}
