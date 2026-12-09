import { beforeEach, describe, expect, it } from "vitest";
import { initialPlace, defaultPreferences } from "./weather";
import { readStored, rememberPlace, STORAGE_KEY, writeStored } from "./storage";

beforeEach(() => localStorage.clear());

describe("almacenamiento local", () => {
  it("guarda preferencias y ciudades sin guardar coordenadas GPS", () => {
    const lists = rememberPlace({ favorites: [], recent: [] }, initialPlace);
    const gps = { ...initialPlace, id: "gps:41.2,1.1" };
    expect(rememberPlace(lists, gps).recent).toHaveLength(1);
    expect(
      writeStored(
        { ...lists, favorites: [initialPlace] },
        { ...defaultPreferences, temperature: "fahrenheit" },
      ),
    ).toBe(true);
    expect(readStored().prefs.temperature).toBe("fahrenheit");
    expect(readStored().lists.favorites[0].name).toBe("Reus");
    expect(localStorage.getItem(STORAGE_KEY)).not.toContain("gps:");
  });

  it("ignora datos corruptos y solo admite ubicaciones válidas", () => {
    localStorage.setItem(STORAGE_KEY, "{invalido");
    expect(readStored().lists.recent).toEqual([]);
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        favorites: [{ ...initialPlace, latitude: 999 }, initialPlace],
        prefs: { temperature: "invalida", wind: "mph", clock: "12" },
      }),
    );
    expect(readStored().lists.favorites).toEqual([initialPlace]);
    expect(readStored().prefs).toEqual({
      temperature: "celsius",
      wind: "mph",
      clock: "12",
    });
  });
});
