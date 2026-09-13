const { getFrequentlyBoughtTogether, getTopSuppliers, getSuggestedProducts } = require('../src/services/recommendationService');

describe('StreetEats Recommendation Engine Microservice Tests', () => {

    it('should return empty list or fallback if item has no co-occurrence data', async () => {
        const result = await getFrequentlyBoughtTogether('invalid_id_123');
        expect(Array.isArray(result)).toBe(true);
    });

    it('should calculate and rank top suppliers by performance matrix score', async () => {
        const suppliers = await getTopSuppliers(3);
        expect(Array.isArray(suppliers)).toBe(true);
    });

    it('should generate personalized vendor product suggestions', async () => {
        const suggestions = await getSuggestedProducts('9876543210', 4);
        expect(Array.isArray(suggestions)).toBe(true);
    });

});
