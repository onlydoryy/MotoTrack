import { useState } from "react";
import type { ChangeEvent } from "react";
import { useUi } from "../../components/ui";
import { checkFile, readAsDataUrl } from "../../lib/images";
import PhotoCropDialog from "./PhotoCropDialog";

const maxPhotoBytes = 15 * 1024 * 1024;

// Handles choosing a photo file and framing it. Render `dialog` and attach `onFileChange` to a file input.
export function usePhotoPicker(onPicked: (dataUrl: string) => void) {
  const ui = useUi();
  const [source, setSource] = useState<string | null>(null);

  async function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    const problem = checkFile(file, ["image/*"], maxPhotoBytes, "a JPG, PNG or WebP photo");
    if (problem) { ui.toast(problem, "bad"); return; }
    try {
      setSource(await readAsDataUrl(file));
    } catch {
      ui.toast("That photo couldn't be opened. Try another one.", "bad");
    }
  }

  const dialog = source && (
    <PhotoCropDialog source={source} onCancel={() => setSource(null)}
      onConfirm={(dataUrl) => { setSource(null); onPicked(dataUrl); }} />
  );

  return { onFileChange, dialog };
}
