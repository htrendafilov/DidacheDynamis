import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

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
