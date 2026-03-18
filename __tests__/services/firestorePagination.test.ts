/**
 * FIRESTORE PAGINATION TESTS
 *
 * Tests getArtistPortfolio and getArtistTrips — both return a PageResult<T>
 * with hasMore derived from whether the snapshot matched the page size.
 */

// ─── Firestore SDK mocks ──────────────────────────────────────────────────────

const mockGetDocs = jest.fn();
const mockQuery = jest.fn((...args) => ({ _query: args }));
const mockWhere = jest.fn((...args) => ({ _where: args }));
const mockOrderBy = jest.fn((...args) => ({ _orderBy: args }));
const mockLimit = jest.fn((n) => ({ _limit: n }));
const mockCollection = jest.fn((db, col) => ({ _col: col }));
const mockStartAfter = jest.fn((doc) => ({ _startAfter: doc }));

jest.mock("firebase/firestore", () => ({
  doc: jest.fn((db, col, id) => ({ _col: col, _id: id })),
  collection: (...args: any[]) => mockCollection(...args),
  getDoc: jest.fn(),
  getDocs: (...args: any[]) => mockGetDocs(...args),
  setDoc: jest.fn(),
  updateDoc: jest.fn(),
  deleteDoc: jest.fn(),
  addDoc: jest.fn(),
  query: (...args: any[]) => mockQuery(...args),
  where: (...args: any[]) => mockWhere(...args),
  orderBy: (...args: any[]) => mockOrderBy(...args),
  limit: (n: any) => mockLimit(n),
  startAfter: (...args: any[]) => mockStartAfter(...args),
  onSnapshot: jest.fn(),
  serverTimestamp: jest.fn(() => ({ _type: "serverTimestamp" })),
  Timestamp: {
    fromDate: (d: Date) => ({ toDate: () => d, _type: "timestamp" }),
    now: () => ({ toDate: () => new Date(), _type: "timestamp" }),
    prototype: {},
  },
}));

import { getArtistPortfolio, getArtistTrips } from "../../src/services/firebase/firestore";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeFakeDoc(id: string, data: Record<string, any>) {
  return { id, data: () => data };
}

// ─── getArtistPortfolio ───────────────────────────────────────────────────────

describe("getArtistPortfolio", () => {
  beforeEach(() => jest.clearAllMocks());

  it("returns a PageResult with the mapped posts", async () => {
    const postData = {
      artistId: "artist-1",
      imageUrl: "https://img.test/photo.jpg",
      isPublic: true,
      likeCount: 0,
    };
    mockGetDocs.mockResolvedValue({
      docs: [makeFakeDoc("post-1", postData)],
    });

    const result = await getArtistPortfolio("artist-1");

    expect(result.data).toHaveLength(1);
    expect(result.data[0].id).toBe("post-1");
    expect(result.data[0].artistId).toBe("artist-1");
  });

  it("returns hasMore=false when docs.length is less than pageSize", async () => {
    // With a custom pageSize of 5 but only 3 docs returned, hasMore must be false
    mockGetDocs.mockResolvedValue({
      docs: [
        makeFakeDoc("post-1", { artistId: "artist-1", isPublic: true }),
        makeFakeDoc("post-2", { artistId: "artist-1", isPublic: true }),
        makeFakeDoc("post-3", { artistId: "artist-1", isPublic: true }),
      ],
    });

    const result = await getArtistPortfolio("artist-1", null, 5);

    expect(result.hasMore).toBe(false);
  });

  it("returns hasMore=true when docs.length equals pageSize", async () => {
    // pageSize of 2, and exactly 2 docs come back → there may be more
    mockGetDocs.mockResolvedValue({
      docs: [
        makeFakeDoc("post-1", { artistId: "artist-1", isPublic: true }),
        makeFakeDoc("post-2", { artistId: "artist-1", isPublic: true }),
      ],
    });

    const result = await getArtistPortfolio("artist-1", null, 2);

    expect(result.hasMore).toBe(true);
  });

  it("returns lastDoc as the last QueryDocumentSnapshot in the result", async () => {
    const doc1 = makeFakeDoc("post-1", { artistId: "artist-1", isPublic: true });
    const doc2 = makeFakeDoc("post-2", { artistId: "artist-1", isPublic: true });
    mockGetDocs.mockResolvedValue({ docs: [doc1, doc2] });

    const result = await getArtistPortfolio("artist-1", null, 2);

    expect(result.lastDoc).toBe(doc2);
  });

  it("returns lastDoc=null when the snapshot is empty", async () => {
    mockGetDocs.mockResolvedValue({ docs: [] });

    const result = await getArtistPortfolio("artist-1");

    expect(result.data).toEqual([]);
    expect(result.hasMore).toBe(false);
    expect(result.lastDoc).toBeNull();
  });

  it("passes the cursor to startAfter when an 'after' doc is provided", async () => {
    const cursor = makeFakeDoc("post-0", {});
    mockGetDocs.mockResolvedValue({ docs: [] });

    await getArtistPortfolio("artist-1", cursor as any);

    expect(mockStartAfter).toHaveBeenCalledWith(cursor);
  });

  it("filters by artistId and isPublic", async () => {
    mockGetDocs.mockResolvedValue({ docs: [] });

    await getArtistPortfolio("artist-42");

    expect(mockWhere).toHaveBeenCalledWith("artistId", "==", "artist-42");
    expect(mockWhere).toHaveBeenCalledWith("isPublic", "==", true);
  });
});

// ─── getArtistTrips ───────────────────────────────────────────────────────────

describe("getArtistTrips", () => {
  beforeEach(() => jest.clearAllMocks());

  it("returns a PageResult with the mapped trips", async () => {
    const tripData = {
      artistId: "artist-1",
      city: "Tokyo",
      country: "Japan",
      startDate: { toDate: () => new Date("2025-09-01") },
      endDate: { toDate: () => new Date("2025-09-14") },
    };
    mockGetDocs.mockResolvedValue({
      docs: [makeFakeDoc("trip-1", tripData)],
    });

    const result = await getArtistTrips("artist-1");

    expect(result.data).toHaveLength(1);
    expect(result.data[0].id).toBe("trip-1");
    expect(result.data[0].artistId).toBe("artist-1");
  });

  it("returns hasMore=false when docs.length is less than pageSize", async () => {
    mockGetDocs.mockResolvedValue({
      docs: [makeFakeDoc("trip-1", { artistId: "artist-1" })],
    });

    const result = await getArtistTrips("artist-1", null, 10);

    expect(result.hasMore).toBe(false);
  });

  it("returns hasMore=true when docs.length equals pageSize", async () => {
    mockGetDocs.mockResolvedValue({
      docs: [
        makeFakeDoc("trip-1", { artistId: "artist-1" }),
        makeFakeDoc("trip-2", { artistId: "artist-1" }),
      ],
    });

    const result = await getArtistTrips("artist-1", null, 2);

    expect(result.hasMore).toBe(true);
  });

  it("returns lastDoc=null when the snapshot is empty", async () => {
    mockGetDocs.mockResolvedValue({ docs: [] });

    const result = await getArtistTrips("artist-1");

    expect(result.data).toEqual([]);
    expect(result.hasMore).toBe(false);
    expect(result.lastDoc).toBeNull();
  });

  it("passes the cursor to startAfter when an 'after' doc is provided", async () => {
    const cursor = makeFakeDoc("trip-0", {});
    mockGetDocs.mockResolvedValue({ docs: [] });

    await getArtistTrips("artist-1", cursor as any);

    expect(mockStartAfter).toHaveBeenCalledWith(cursor);
  });

  it("filters by artistId", async () => {
    mockGetDocs.mockResolvedValue({ docs: [] });

    await getArtistTrips("artist-99");

    expect(mockWhere).toHaveBeenCalledWith("artistId", "==", "artist-99");
  });

  it("orders trips by startDate ascending", async () => {
    mockGetDocs.mockResolvedValue({ docs: [] });

    await getArtistTrips("artist-1");

    expect(mockOrderBy).toHaveBeenCalledWith("startDate", "asc");
  });
});
