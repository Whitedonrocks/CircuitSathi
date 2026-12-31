const { rankRecommendations } = require('../../src/services/recommendationService');
const { COMPONENTS_DATA } = require('../../src/seeds/componentsData');

const bySlug = (slug) => ({
  _id: slug,
  ...COMPONENTS_DATA.find((c) => c.slug === slug),
});

describe('Content-based Recommendations (unit, REQ-13)', () => {
  test('Ranks compatible 3.3V sensor above incompatible 5V sensor for ESP32 board', () => {
    const esp32 = bySlug('esp32-devkit-v1');
    const candidates = [
      {
        _id: 'l-hcsr04',
        componentId: bySlug('hc-sr04-ultrasonic'),
        avgRating: 4.5,
        sellerId: { sellerStats: { avgRating: 4.5 } },
      },
      {
        _id: 'l-bmp280',
        componentId: bySlug('bmp280-pressure'),
        avgRating: 4.5,
        sellerId: { sellerStats: { avgRating: 4.5 } },
      },
      {
        _id: 'l-breadboard',
        componentId: bySlug('mb102-breadboard-830'),
        avgRating: 4.2,
        sellerId: { sellerStats: { avgRating: 4.2 } },
      },
    ];

    const ranked = rankRecommendations(esp32, candidates, 3);
    expect(ranked[0].listing._id).toBe('l-bmp280');
    expect(ranked[ranked.length - 1].listing._id).toBe('l-hcsr04');
  });
});
