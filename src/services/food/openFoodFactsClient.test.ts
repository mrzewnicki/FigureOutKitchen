import {createOpenFoodFactsClient} from './openFoodFactsClient';

describe('createOpenFoodFactsClient', () => {
  it('traktuje HTTP 404 jako brak produktu (OFF v2)', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({status: 0, status_verbose: 'product not found'}),
    });

    const client = createOpenFoodFactsClient({
      userAgent: 'FigureOutKitchen/0.1.0 (test)',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    const result = await client.fetchByBarcode('5900512300016');
    expect(result).toEqual({
      ok: true,
      status: 0,
      barcode: '5900512300016',
    });
    expect(fetchImpl).toHaveBeenCalledWith(
      expect.stringContaining('/api/v2/product/5900512300016.json'),
      expect.objectContaining({
        headers: expect.objectContaining({
          'User-Agent': 'FigureOutKitchen/0.1.0 (test)',
          'X-User-Agent': 'FigureOutKitchen/0.1.0 (test)',
        }),
      }),
    );
  });

  it('zwraca parse gdy ciało nie jest JSON', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('Unexpected token');
      },
    });

    const client = createOpenFoodFactsClient({
      userAgent: 'FigureOutKitchen/0.1.0 (test)',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    const result = await client.fetchByBarcode('3017620422003');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('parse');
    }
  });

  it('mapuje produkt ze statusem 1', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        status: 1,
        code: '3017620422003',
        product: {product_name: 'Nutella'},
      }),
    });

    const client = createOpenFoodFactsClient({
      userAgent: 'FigureOutKitchen/0.1.0 (test)',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    const result = await client.fetchByBarcode('3017620422003');
    expect(result).toEqual({
      ok: true,
      status: 1,
      barcode: '3017620422003',
      product: {product_name: 'Nutella'},
    });
  });
});
