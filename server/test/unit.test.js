import test from 'node:test';
import assert from 'node:assert/strict';
import { filters, integer, id, date } from '../src/domain.js';
test('les dates couvrent le dernier jour complet en UTC', () => {
  const match = filters({ debut: '2026-10-01', fin: '2026-10-31' }, 'livree');
  assert.equal(match.statut, 'livree');
  assert.equal(match.dateCommande.$gte.toISOString(), '2026-10-01T00:00:00.000Z');
  assert.equal(match.dateCommande.$lt.toISOString(), '2026-11-01T00:00:00.000Z');
});
test('refuse les dates impossibles et les intervalles inversés', () => {
  for (const value of ['2026-02-30', '2026-13-01', 'hier', '2026-1-1']) assert.throws(() => date(value));
  assert.throws(() => filters({ debut: '2026-11-01', fin: '2026-10-01' }));
});
test('valide statut et paramètres scalaires', () => {
  assert.throws(() => filters({ statut: 'inconnu' }));
  assert.throws(() => filters({ statut: ['livree', 'annulee'] }));
  assert.throws(() => filters({ recherche: { $ne: null } }));
  assert.deepEqual(filters({ statut: 'tous' }), {});
});
test('borne la pagination', () => {
  assert.equal(integer(undefined, 20, 100), 20);
  assert.equal(integer('100', 20, 100), 100);
  for (const value of ['0', '-1', '1.2', '101', '2abc', ['2']]) assert.throws(() => integer(value, 20, 100));
});
test('les recherches traitent les symboles comme du texte', () => {
  const match = filters({ recherche: 'CMD-.*' });
  assert.equal(new RegExp(match.numero.$regex).test('CMD-00001'), false);
  assert.equal(new RegExp(match.numero.$regex).test('CMD-.*'), true);
});
test('les identifiants acceptent uniquement 24 caractères hexadécimaux', () => {
  assert.equal(id('7a4e20260400000000000001').toHexString(), '7a4e20260400000000000001');
  for (const value of ['', 'abc', 'z'.repeat(24), { $ne: null }]) assert.throws(() => id(value));
});
