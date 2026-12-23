import { clone } from "../plan/model.ts";
import type { Plan } from "../plan/model.ts";
import * as storage from "../persistence/storage.ts";

// A revision prevents an older queued save from reporting the latest plan as saved.
export function createProjectSaver(getPlan: () => Plan, setStatus: (status: string) => void, toast: (message: string) => void) {
  let timer: ReturnType<typeof setTimeout>;
  let queue = Promise.resolve();
  let revision = 0;
  return {
    schedule() {
      const current = ++revision;
      clearTimeout(timer);
      setStatus("Saving…");
      const snapshot = clone(getPlan());
      timer = setTimeout(() => {
        queue = queue.then(() => storage.save(snapshot)).then(() => {
          if (current === revision) setStatus("Saved on this device");
        }).catch(() => {
          if (current !== revision) return;
          setStatus("Save failed · export a backup");
          toast("Local storage is unavailable or full. Export your project to keep a copy.");
        });
      }, 350);
    },
    cancelPending() { clearTimeout(timer); },
    async flush() {
      clearTimeout(timer);
      await queue;
      await storage.save(clone(getPlan()));
    },
    saveBeforeUnload() {
      clearTimeout(timer);
      void storage.save(clone(getPlan()));
    },
  };
}
