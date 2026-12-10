import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { createTopic, db } from "../data/notes";
import i18n from "../i18n";
import { NotesPane } from "./NotesPane";

it("reports a restore in the language selected while the backup was being read", async () => {
  await i18n.changeLanguage("en");
  const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
  try {
    const backup = JSON.stringify({
      format: "bible-app-notes",
      version: 1,
      exportedAt: 1,
      notes: [],
    });
    let finishRead!: (value: string) => void;
    const read = new Promise<string>((resolve) => {
      finishRead = resolve;
    });
    const file = Object.assign(new File([backup], "notes.json"), {
      text: vi.fn(() => read),
    });
    render(<NotesPane pane={{ id: "notes", type: "notes", workId: "", osis: "Gen", chapter: 1 }} />);

    fireEvent.change(screen.getByLabelText("Restore…"), { target: { files: [file] } });
    await waitFor(() => expect(file.text).toHaveBeenCalledOnce());
    await act(async () => {
      await i18n.changeLanguage("bg");
    });
    finishRead(backup);

    await waitFor(() => expect(alert).toHaveBeenCalledOnce());
    expect(alert).toHaveBeenCalledWith(
      "Импортирани: 0; без промяна: 0; запазени конфликтни копия: 0.",
    );
  } finally {
    alert.mockRestore();
  }
});

it("reports an image decode failure in the active language after leaving Notes", async () => {
  await i18n.changeLanguage("en");
  const noteId = await createTopic("Image test note");
  const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
  let rejectDecode!: (error: Error) => void;
  const decoding = new Promise<ImageBitmap>((_, reject) => {
    rejectDecode = reject;
  });
  const decode = vi.fn(() => decoding);
  vi.stubGlobal("createImageBitmap", decode);
  try {
    const { unmount } = render(
      <NotesPane pane={{ id: "notes", type: "notes", workId: "", osis: "Gen", chapter: 1 }} />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Image test note" }));
    const toolbar = await screen.findByRole("toolbar", { name: "Formatting" });
    const image = new File(["corrupt image"], "image.png", { type: "image/png" });
    fireEvent.change(toolbar.querySelector('input[type="file"]')!, {
      target: { files: [image] },
    });
    expect(decode).toHaveBeenCalledWith(image);

    unmount();
    await i18n.changeLanguage("bg");
    rejectDecode(new Error("Image decoding failed"));

    await waitFor(() => expect(alert).toHaveBeenCalledOnce());
    expect(alert).toHaveBeenCalledWith("Изображението не можа да се прочете.");
  } finally {
    alert.mockRestore();
    vi.unstubAllGlobals();
    await db.notes.delete(noteId);
  }
});
