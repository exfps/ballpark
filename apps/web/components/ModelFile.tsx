"use client";
import { useRef } from "react";

type Props = {
  isSample: boolean;
  onLoad: (text: string, fileName: string) => void;
  onSave: () => void;
  onReset: () => void;
};

/** Load, save and reset controls for the model file. */
export function ModelFile({ isSample, onLoad, onSave, onReset }: Props) {
  const input = useRef<HTMLInputElement>(null);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    onLoad(await file.text(), file.name);
    // Clear the value so choosing the same file again still fires onChange.
    if (input.current) input.current.value = "";
  };

  return (
    <div className="filebar">
      <button type="button" onClick={() => input.current?.click()}>Load model</button>
      <button type="button" onClick={onSave}>Save model</button>
      {isSample ? null : <button type="button" onClick={onReset}>Back to sample</button>}
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        hidden
        aria-label="Choose a model JSON file"
        onChange={(e) => void pick(e.target.files?.[0])}
      />
    </div>
  );
}
