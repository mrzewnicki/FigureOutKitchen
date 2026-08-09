import {normalize} from '../search/normalize';
import {resolveNavigationTarget} from './navigationMap';

describe('resolveNavigationTarget', () => {
  it('mapuje lodówkę / spiżarnię / produkty', () => {
    expect(resolveNavigationTarget(normalize('lodówka'))).toBe('Pantry.List');
    expect(resolveNavigationTarget(normalize('spiżarnia'))).toBe('Pantry.List');
    expect(resolveNavigationTarget(normalize('produkty'))).toBe('Pantry.List');
  });

  it('mapuje przepisy i znajdź przepis', () => {
    expect(resolveNavigationTarget(normalize('przepisy'))).toBe('Recipes.List');
    expect(resolveNavigationTarget(normalize('znajdź przepis'))).toBe(
      'Recipes.Find',
    );
    expect(resolveNavigationTarget(normalize('co ugotować'))).toBe(
      'Recipes.Find',
    );
  });

  it('mapuje kalendarz', () => {
    expect(resolveNavigationTarget(normalize('kalendarz'))).toBe(
      'Calendar.Week',
    );
    expect(resolveNavigationTarget(normalize('plan'))).toBe('Calendar.Week');
  });

  it('mapuje listę zakupów i zakupy na listę list', () => {
    expect(resolveNavigationTarget(normalize('lista zakupów'))).toBe(
      'Shopping.Lists',
    );
    expect(resolveNavigationTarget(normalize('zakupy'))).toBe('Shopping.Lists');
  });

  it('mapuje kuchnię, kalkulator i ustawienia', () => {
    expect(resolveNavigationTarget(normalize('kuchnia'))).toBe(
      'Equipment.List',
    );
    expect(resolveNavigationTarget(normalize('kalkulator'))).toBe(
      'Calculators.Home',
    );
    expect(resolveNavigationTarget(normalize('ustawienia'))).toBe(
      'Settings.Home',
    );
  });

  it('zwraca undefined dla nieznanej frazy', () => {
    expect(resolveNavigationTarget(normalize('xyz'))).toBeUndefined();
    expect(resolveNavigationTarget('')).toBeUndefined();
  });
});
