import { test, expect } from "bun:test";
import { createRoot } from "solid-js";
import { createVoicing } from "./voicing";

const make = (search = "") => createRoot(() => createVoicing({ search }));

test("começa vazio sem URL", () => {
  const s = make();
  expect(s.voicing()).toEqual([null, null, null, null, null, null]);
});

test("lê o voicing inicial da URL", () => {
  const s = make("?v=x23233");
  expect(s.voicing()).toEqual([null, 2, 3, 2, 3, 3]);
  expect(s.stagger()).toBe(true);
});

test("ignora URL inválida", () => {
  expect(make("?v=zzz").voicing()).toEqual([null, null, null, null, null, null]);
});

test("tocar numa casa a marca e devolve o valor", () => {
  const s = make();
  expect(s.tapFret(2, 3)).toBe(3);
  expect(s.voicing()[2]).toBe(3);
  expect(s.stagger()).toBe(false);
});

test("tocar de novo na mesma casa abafa a corda", () => {
  const s = make();
  s.tapFret(2, 3);
  expect(s.tapFret(2, 3)).toBeNull();
  expect(s.voicing()[2]).toBeNull();
});

test("tocar em outra casa move a marcação", () => {
  const s = make();
  s.tapFret(2, 3);
  expect(s.tapFret(2, 5)).toBe(5);
  expect(s.voicing()[2]).toBe(5);
});

test("corda solta alterna entre solta e abafada", () => {
  const s = make();
  expect(s.tapOpen(0)).toBe(0);
  expect(s.voicing()[0]).toBe(0);
  expect(s.tapOpen(0)).toBeNull();
  expect(s.voicing()[0]).toBeNull();
});

test("tocar uma casa sobre corda solta a substitui", () => {
  const s = make();
  s.tapOpen(1);
  expect(s.tapFret(1, 2)).toBe(2);
});

test("limpar zera tudo e pede animação em cascata", () => {
  const s = make("?v=x23233");
  s.tapFret(0, 1);
  s.clear();
  expect(s.voicing().every((f) => f === null)).toBe(true);
  expect(s.stagger()).toBe(true);
});
