import { test, expect } from "bun:test";
import { buildShareUrl, decodeVoicing, encodeVoicing, readVoicingFromSearch } from "./urlState";

test("codifica e decodifica voicings", () => {
  expect(encodeVoicing([null, 2, 3, 2, 3, 3])).toBe("x23233");
  expect(encodeVoicing([null, null, null, null, null, null])).toBe("");
  expect(decodeVoicing("x23233")).toEqual([null, 2, 3, 2, 3, 3]);
  expect(decodeVoicing("X32010")).toEqual([null, 3, 2, 0, 1, 0]);
});

test("rejeita voicings inválidos ou vazios", () => {
  expect(decodeVoicing(null)).toBeNull();
  expect(decodeVoicing("")).toBeNull();
  expect(decodeVoicing("xxxxxx")).toBeNull();
  expect(decodeVoicing("x2323")).toBeNull();
  expect(decodeVoicing("x23236")).toBeNull();
  expect(decodeVoicing("x2323a")).toBeNull();
});

test("lê e constrói URL de compartilhamento preservando outros parâmetros", () => {
  expect(readVoicingFromSearch("?v=x32010")).toEqual([null, 3, 2, 0, 1, 0]);
  expect(readVoicingFromSearch("?foo=1&v=022100")).toEqual([0, 2, 2, 1, 0, 0]);
  expect(readVoicingFromSearch("?v=invalido")).toBeNull();

  expect(buildShareUrl([null, 2, 3, 2, 3, 3], "https://acordes.app/?utm=1#top")).toBe(
    "https://acordes.app/?utm=1&v=x23233#top",
  );
  expect(buildShareUrl([null, null, null, null, null, null], "https://acordes.app/?v=x23233")).toBe(
    "https://acordes.app/",
  );
});
