/**
 * Places lookups are cached in memory so panning the map back and forth
 * does not call the proxy again for the same area.
 */
const mockProxy = jest.fn();

jest.mock("firebase/functions", () => ({
  httpsCallable: () => (args: unknown) => mockProxy(args),
}));

import {
  searchNearbyTattooShops,
  getPlaceDetails,
  clearPlacesCache,
} from "../../src/services/googlePlaces";

describe("googlePlaces cache", () => {
  beforeEach(() => {
    mockProxy.mockReset();
    clearPlacesCache();
  });

  it("reuses nearby results for the same map cell", async () => {
    mockProxy.mockResolvedValue({ data: { results: [{ placeId: "a" }] } });

    await searchNearbyTattooShops(38.7223, -9.1393, 5000);
    const again = await searchNearbyTattooShops(38.7241, -9.1388, 5000);

    expect(mockProxy).toHaveBeenCalledTimes(1);
    expect(again).toEqual([{ placeId: "a" }]);
  });

  it("asks again for a different area", async () => {
    mockProxy.mockResolvedValue({ data: { results: [] } });

    await searchNearbyTattooShops(38.72, -9.14, 5000);
    await searchNearbyTattooShops(41.15, -8.61, 5000);

    expect(mockProxy).toHaveBeenCalledTimes(2);
  });

  it("does not cache failures", async () => {
    mockProxy.mockRejectedValueOnce(new Error("offline"));
    mockProxy.mockResolvedValueOnce({ data: { results: [{ placeId: "b" }] } });

    expect(await searchNearbyTattooShops(38.72, -9.14)).toEqual([]);
    expect(await searchNearbyTattooShops(38.72, -9.14)).toEqual([{ placeId: "b" }]);
  });

  it("caches place details by id", async () => {
    mockProxy.mockResolvedValue({ data: { placeId: "p1", name: "Studio", address: "Rua", latitude: 1, longitude: 2 } });

    await getPlaceDetails("p1");
    const second = await getPlaceDetails("p1");

    expect(mockProxy).toHaveBeenCalledTimes(1);
    expect(second?.name).toBe("Studio");
  });
});
