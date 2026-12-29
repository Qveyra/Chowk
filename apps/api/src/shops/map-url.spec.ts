import { extractCoordsFromMapUrl, resolveCoordsFromMapUrl } from "./map-url";

describe("map-url", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  describe("extractCoordsFromMapUrl", () => {
    it("extracts exact pin coordinates from !3d..!4d..", () => {
      const url =
        "https://www.google.com/maps/place/Endeavor+Nepal/@27.6815,85.3323,17z/data=!3m1!1e3!8m2!3d27.6814968!4d85.3323487";
      expect(extractCoordsFromMapUrl(url)).toEqual({ lat: 27.6814968, lng: 85.3323487 });
    });

    it("extracts coordinates from @lat,lng when no pin is present", () => {
      expect(extractCoordsFromMapUrl("https://www.google.com/maps/@27.7172,85.324,15z")).toEqual({
        lat: 27.7172,
        lng: 85.324,
      });
    });

    it("extracts coordinates from query params q/query/ll/center", () => {
      expect(extractCoordsFromMapUrl("https://maps.google.com/?q=27.7,85.3")).toEqual({
        lat: 27.7,
        lng: 85.3,
      });
      expect(extractCoordsFromMapUrl("https://maps.google.com/?query=27.7, 85.3")).toEqual({
        lat: 27.7,
        lng: 85.3,
      });
      expect(extractCoordsFromMapUrl("https://maps.google.com/?ll=27.7,85.3")).toEqual({
        lat: 27.7,
        lng: 85.3,
      });
      expect(extractCoordsFromMapUrl("https://maps.google.com/?center=-27.7,85.3")).toEqual({
        lat: -27.7,
        lng: 85.3,
      });
    });

    it("returns null for empty, invalid, or out-of-range inputs", () => {
      expect(extractCoordsFromMapUrl("")).toBeNull();
      expect(extractCoordsFromMapUrl("not-a-url")).toBeNull();
      expect(extractCoordsFromMapUrl("https://maps.google.com/?q=Kathmandu")).toBeNull();
      expect(extractCoordsFromMapUrl("https://maps.google.com/?q=95,85")).toBeNull();
      expect(extractCoordsFromMapUrl("https://maps.google.com/@95,200")).toBeNull();
      expect(extractCoordsFromMapUrl("https://maps.google.com/!3d95!4d200")).toBeNull();
    });
  });

  describe("resolveCoordsFromMapUrl", () => {
    it("returns direct coords without calling fetch", async () => {
      const fetchSpy = jest.fn();
      global.fetch = fetchSpy as unknown as typeof fetch;
      const result = await resolveCoordsFromMapUrl(
        "https://www.google.com/maps/@27.7172,85.324,15z",
      );
      expect(result).toEqual({ lat: 27.7172, lng: 85.324 });
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("rejects non-allowlisted hosts, non-http protocols, invalid urls, and credentials", async () => {
      const fetchSpy = jest.fn();
      global.fetch = fetchSpy as unknown as typeof fetch;
      expect(await resolveCoordsFromMapUrl("https://evil.example/abc")).toBeNull();
      expect(await resolveCoordsFromMapUrl("ftp://maps.app.goo.gl/abc")).toBeNull();
      expect(await resolveCoordsFromMapUrl("https://user:pass@maps.app.goo.gl/abc")).toBeNull();
      expect(await resolveCoordsFromMapUrl("not-a-url")).toBeNull();
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("follows an allowlisted short-link redirect and extracts coords", async () => {
      const fetchSpy = jest.fn().mockResolvedValueOnce({
        headers: new Headers({
          location:
            "https://www.google.com/maps/place/Test/@27.68,85.33,17z/data=!3d27.6814!4d85.3323",
        }),
      });
      global.fetch = fetchSpy as unknown as typeof fetch;

      const result = await resolveCoordsFromMapUrl("https://maps.app.goo.gl/8GZEe5K9vWZShGwf8");
      expect(result).toEqual({ lat: 27.6814, lng: 85.3323 });
      expect(fetchSpy).toHaveBeenCalledWith(
        "https://maps.app.goo.gl/8GZEe5K9vWZShGwf8",
        expect.objectContaining({ method: "GET", redirect: "manual" }),
      );
    });

    it("follows multi-hop allowlisted redirects and returns null if no location or fetch fails", async () => {
      const fetchSpy = jest
        .fn()
        .mockResolvedValueOnce({
          headers: new Headers({ location: "https://goo.gl/maps/hop2" }),
        })
        .mockResolvedValueOnce({
          headers: new Headers({
            location: "https://www.google.com/maps/@27.7,85.3,16z",
          }),
        });
      global.fetch = fetchSpy as unknown as typeof fetch;

      expect(await resolveCoordsFromMapUrl("https://maps.app.goo.gl/hop1")).toEqual({
        lat: 27.7,
        lng: 85.3,
      });

      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({ headers: new Headers() }) as unknown as typeof fetch;
      expect(await resolveCoordsFromMapUrl("https://maps.app.goo.gl/no-loc")).toBeNull();

      global.fetch = jest
        .fn()
        .mockRejectedValueOnce(new Error("network")) as unknown as typeof fetch;
      expect(await resolveCoordsFromMapUrl("https://maps.app.goo.gl/err")).toBeNull();
    });
  });
});
