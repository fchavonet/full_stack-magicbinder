import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getCachedCollection, cacheCollection } from "../js/cache.js";

vi.mock("../js/cache.js", () => ({
  getCachedCollection: vi.fn(),
  cacheCollection: vi.fn()
}));

const collection = {
  id: "test",
  name: "Test Collection"
};

const sets = [
  {
    code: "tst",
    name: "Test Collection",
    digital: false
  },
  {
    code: "tst2",
    name: "Test Collection Extras",
    digital: false
  },
  {
    code: "digital",
    name: "Test Collection Digital",
    digital: true
  },
  {
    code: "other",
    name: "Other Collection",
    digital: false
  }
];

const cards = [
  {
    id: "1",
    name: "First Card"
  },
  {
    id: "2",
    name: "Second Card"
  }
];

function createResponse(data, options = {}) {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      data,
      has_more: false,
      ...options
    })
  };
}

let api;
let fetchMock;

beforeEach(async () => {
  vi.resetModules();
  vi.resetAllMocks();

  fetchMock = vi.fn();

  vi.stubGlobal("fetch", fetchMock);

  getCachedCollection.mockResolvedValue(null);
  cacheCollection.mockResolvedValue(undefined);

  api = await import("../js/api.js");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("fetchSets", () => {
  it("fetches the Scryfall sets", async () => {
    fetchMock.mockResolvedValue(createResponse(sets));

    await expect(api.fetchSets()).resolves.toEqual(sets);

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.scryfall.com/sets",
      expect.objectContaining({
        signal: expect.anything()
      })
    );
  });

  it("reuses cached sets", async () => {
    fetchMock.mockResolvedValue(createResponse(sets));

    await api.fetchSets();
    await api.fetchSets();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("shares simultaneous requests", async () => {
    fetchMock.mockResolvedValue(createResponse(sets));

    const results = await Promise.all([
      api.fetchSets(),
      api.fetchSets(),
      api.fetchSets()
    ]);

    expect(results).toEqual([sets, sets, sets]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects unsuccessful HTTP responses", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 503
    });

    await expect(api.fetchSets())
      .rejects.toThrow("Scryfall API error: 503");
  });

  it("rejects invalid API responses", async () => {
    fetchMock.mockResolvedValue(createResponse(null));

    await expect(api.fetchSets())
      .rejects.toThrow("Invalid Scryfall response.");
  });

  it("rejects empty API responses", async () => {
    fetchMock.mockResolvedValue(createResponse([]));

    await expect(api.fetchSets())
      .rejects.toThrow("Invalid Scryfall response.");
  });

  it("allows retrying after a failed request", async () => {
    fetchMock
      .mockRejectedValueOnce(new Error("Network error."))
      .mockResolvedValueOnce(createResponse(sets));

    await expect(api.fetchSets())
      .rejects.toThrow("Network error.");

    await expect(api.fetchSets())
      .resolves.toEqual(sets);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("fetchCollectionCards", () => {
  it("fetches cards from matching physical sets", async () => {
    fetchMock
      .mockResolvedValueOnce(createResponse(sets))
      .mockResolvedValueOnce(createResponse(cards));

    await expect(api.fetchCollectionCards(collection))
      .resolves.toEqual(cards);

    const url = new URL(fetchMock.mock.calls[1][0]);

    expect(url.searchParams.get("q")).toBe(
      "(set:tst or set:tst2) lang:en game:paper include:extras"
    );

    expect(url.searchParams.get("unique")).toBe("prints");
    expect(url.searchParams.get("order")).toBe("set");
    expect(url.searchParams.get("dir")).toBe("asc");
  });

  it("rejects collections without matching sets", async () => {
    fetchMock.mockResolvedValue(createResponse(sets));

    await expect(api.fetchCollectionCards({
      id: "unknown",
      name: "Unknown Collection"
    })).rejects.toThrow("No sets found for Unknown Collection.");

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fetches every page of a collection", async () => {
    const nextPage = "https://api.scryfall.com/cards/search?page=2";

    fetchMock
      .mockResolvedValueOnce(createResponse(sets))
      .mockResolvedValueOnce(createResponse([cards[0]], {
        has_more: true,
        next_page: nextPage
      }))
      .mockResolvedValueOnce(createResponse([cards[1]]));

    await expect(api.fetchCollectionCards(collection))
      .resolves.toEqual(cards);

    expect(fetchMock).toHaveBeenCalledTimes(3);

    expect(fetchMock.mock.calls[2][0]).toBe(nextPage);
  });

  it("rejects pagination without a next page", async () => {
    fetchMock
      .mockResolvedValueOnce(createResponse(sets))
      .mockResolvedValueOnce(createResponse(cards, {
        has_more: true
      }));

    await expect(api.fetchCollectionCards(collection))
      .rejects.toThrow("Invalid Scryfall pagination.");
  });

  it("rejects pagination pointing to the current page", async () => {
    fetchMock
      .mockResolvedValueOnce(createResponse(sets))
      .mockImplementationOnce(async url => {
        return createResponse(cards, {
          has_more: true,
          next_page: url
        });
      });

    await expect(api.fetchCollectionCards(collection))
      .rejects.toThrow("Invalid Scryfall pagination.");
  });
});

describe("getCollectionCards", () => {
  it("returns cached cards without making an HTTP request", async () => {
    getCachedCollection.mockResolvedValue(cards);

    await expect(api.getCollectionCards(collection))
      .resolves.toEqual(cards);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fetches and caches cards when the cache is empty", async () => {
    fetchMock
      .mockResolvedValueOnce(createResponse(sets))
      .mockResolvedValueOnce(createResponse(cards));

    await expect(api.getCollectionCards(collection))
      .resolves.toEqual(cards);

    expect(cacheCollection).toHaveBeenCalledWith(
      collection.id,
      cards
    );
  });

  it("shares simultaneous collection requests", async () => {
    fetchMock
      .mockResolvedValueOnce(createResponse(sets))
      .mockResolvedValueOnce(createResponse(cards));

    const results = await Promise.all([
      api.getCollectionCards(collection),
      api.getCollectionCards(collection)
    ]);

    expect(results).toEqual([cards, cards]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(cacheCollection).toHaveBeenCalledTimes(1);
  });

  it("fetches cards when reading the cache fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => { });

    getCachedCollection.mockRejectedValue(
      new Error("Cache unavailable.")
    );

    fetchMock
      .mockResolvedValueOnce(createResponse(sets))
      .mockResolvedValueOnce(createResponse(cards));

    await expect(api.getCollectionCards(collection))
      .resolves.toEqual(cards);

    expect(console.warn).toHaveBeenCalled();
  });

  it("returns cards even when writing the cache fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => { });

    cacheCollection.mockRejectedValue(
      new Error("Cache unavailable.")
    );

    fetchMock
      .mockResolvedValueOnce(createResponse(sets))
      .mockResolvedValueOnce(createResponse(cards));

    await expect(api.getCollectionCards(collection))
      .resolves.toEqual(cards);

    expect(console.warn).toHaveBeenCalled();
  });
});

describe("loadCollectionForDisplay", () => {
  it("returns cards with a fresh catalog status", async () => {
    getCachedCollection.mockResolvedValue(cards);

    await expect(api.loadCollectionForDisplay(collection))
      .resolves.toEqual({
        cards,
        stale: false
      });
  });

  it("falls back to an expired catalog when the API fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => { });

    getCachedCollection
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(cards);

    fetchMock.mockRejectedValue(new Error("Network error."));

    await expect(api.loadCollectionForDisplay(collection))
      .resolves.toEqual({
        cards,
        stale: true
      });

    expect(getCachedCollection).toHaveBeenCalledWith(
      collection.id,
      true
    );
  });

  it("rejects when neither the API nor the cache is available", async () => {
    fetchMock.mockRejectedValue(new Error("Network error."));

    await expect(api.loadCollectionForDisplay(collection))
      .rejects.toThrow("Network error.");
  });
});