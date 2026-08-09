import {parseCommand} from './parseCommand';

describe('parseCommand', () => {
  describe('ADD_PRODUCT', () => {
    it('rozpoznaje dodaj z ilością i jednostką', () => {
      const result = parseCommand('Dodaj mleko 2 litry');
      expect(result.intent).toBe('ADD_PRODUCT');
      expect(result.entities).toEqual({
        product: 'mleko',
        quantity: 2,
        unit: 'l',
      });
      expect(result.missingFields).toEqual([]);
      expect(result.confidence).toBeGreaterThan(0.9);
    });

    it('rozpoznaje liczbę słowną przed jednostką', () => {
      const result = parseCommand('Dodaj dwa litry mleka');
      expect(result.intent).toBe('ADD_PRODUCT');
      expect(result.entities.quantity).toBe(2);
      expect(result.entities.unit).toBe('l');
      expect(result.entities.product).toBe('mleka');
    });

    it('zgłasza brak quantity i unit', () => {
      const result = parseCommand('Dodaj mleko');
      expect(result.intent).toBe('ADD_PRODUCT');
      expect(result.entities.product).toBe('mleko');
      expect(result.missingFields).toEqual(
        expect.arrayContaining(['quantity', 'unit']),
      );
    });

    it('obsługuje wrzuć / kup / mam', () => {
      expect(parseCommand('Wrzuć masło 1 opakowanie').intent).toBe(
        'ADD_PRODUCT',
      );
      expect(parseCommand('Kup chleb 1 sztuka').entities).toMatchObject({
        product: 'chleb',
        quantity: 1,
        unit: 'piece',
      });
      expect(parseCommand('Mam jajka 6 sztuk').entities).toMatchObject({
        product: 'jajka',
        quantity: 6,
        unit: 'piece',
      });
    });
  });

  describe('REMOVE_PRODUCT', () => {
    it('rozpoznaje usuń / zjadłem / zużyłem', () => {
      expect(parseCommand('Usuń mleko 1 opakowanie')).toMatchObject({
        intent: 'REMOVE_PRODUCT',
        entities: {product: 'mleko', quantity: 1, unit: 'package'},
      });
      expect(parseCommand('Zjadłem masło').intent).toBe('REMOVE_PRODUCT');
      expect(parseCommand('Zużyłem mąkę').entities.product).toBe('make');
    });
  });

  describe('CHECK_STOCK', () => {
    it('rozpoznaje ile mam / czy mam', () => {
      expect(parseCommand('Ile mam mąki')).toMatchObject({
        intent: 'CHECK_STOCK',
        entities: {product: 'maki'},
      });
      expect(parseCommand('Czy mam mleko').intent).toBe('CHECK_STOCK');
    });
  });

  describe('NAVIGATE', () => {
    it('mapuje włącz / pokaż na trasy', () => {
      expect(parseCommand('Włącz lodówka')).toMatchObject({
        intent: 'NAVIGATE',
        entities: {screen: 'Pantry.List'},
      });
      expect(parseCommand('Pokaż listę zakupów')).toMatchObject({
        intent: 'NAVIGATE',
        entities: {screen: 'Shopping.Lists'},
      });
      expect(parseCommand('Otwórz ustawienia').entities.screen).toBe(
        'Settings.Home',
      );
    });
  });

  describe('kroki gotowania', () => {
    it('NEXT_STEP / PREVIOUS_STEP / REPEAT_STEP', () => {
      expect(parseCommand('Dalej').intent).toBe('NEXT_STEP');
      expect(parseCommand('Następny krok').intent).toBe('NEXT_STEP');
      expect(parseCommand('Cofnij').intent).toBe('PREVIOUS_STEP');
      expect(parseCommand('Powtórz').intent).toBe('REPEAT_STEP');
    });

    it('READ_STEP z numerem i READ_DESCRIPTION', () => {
      expect(parseCommand('Przeczytaj krok 3')).toMatchObject({
        intent: 'READ_STEP',
        entities: {stepNumber: 3},
      });
      expect(parseCommand('Przeczytaj opis').intent).toBe('READ_DESCRIPTION');
    });
  });

  describe('zakupy', () => {
    it('MARK_PURCHASED', () => {
      expect(parseCommand('Wziąłem masło')).toMatchObject({
        intent: 'MARK_PURCHASED',
        entities: {product: 'maslo'},
      });
      expect(parseCommand('Mam już mleko').intent).toBe('MARK_PURCHASED');
    });

    it('ADD_TO_SHOPPING i REMOVE_FROM_SHOPPING', () => {
      expect(parseCommand('Dodaj mleko do listy zakupów')).toMatchObject({
        intent: 'ADD_TO_SHOPPING',
        entities: {product: 'mleko'},
      });
      expect(parseCommand('Usuń masło z listy zakupów')).toMatchObject({
        intent: 'REMOVE_FROM_SHOPPING',
        entities: {product: 'maslo'},
      });
    });
  });

  describe('przepisy i zamienniki', () => {
    it('FIND_RECIPE', () => {
      expect(parseCommand('Znajdź przepis').intent).toBe('FIND_RECIPE');
      expect(parseCommand('Co mogę ugotować').intent).toBe('FIND_RECIPE');
    });

    it('FIND_SUBSTITUTE', () => {
      expect(parseCommand('Zamiennik śmietany')).toMatchObject({
        intent: 'FIND_SUBSTITUTE',
        entities: {product: 'smietany'},
      });
    });
  });

  describe('timer i stop', () => {
    it('START_TIMER i STOP', () => {
      expect(parseCommand('Ustaw timer').intent).toBe('START_TIMER');
      expect(parseCommand('Timer 5').entities.quantity).toBe(5);
      expect(parseCommand('Zatrzymaj').intent).toBe('STOP');
      expect(parseCommand('Anuluj').intent).toBe('STOP');
    });
  });

  describe('UNKNOWN', () => {
    it('dla pustego i nierozpoznanego tekstu', () => {
      expect(parseCommand('').intent).toBe('UNKNOWN');
      expect(parseCommand('asdf qwer').intent).toBe('UNKNOWN');
      expect(parseCommand('').confidence).toBe(0);
    });
  });
});
