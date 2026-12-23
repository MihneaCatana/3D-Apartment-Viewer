export function openFilePicker(input: HTMLInputElement, accept: string, callback: (file: File) => Promise<void>, toast: (message: string) => void) {
  input.accept = accept;
  input.value = "";
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    const limit = accept.startsWith("image/") ? 6e6 : 16e6;
    if (file.size > limit) return toast(`Choose a file smaller than ${limit / 1e6} MB.`);
    try { await callback(file); } catch (error) { toast((error as Error).message); }
  };
  input.click();
}
