import { DEFAULT_PLATFORM_SETTINGS } from "@chowk/shared";
import { AdsService } from "./ads.service";

describe("AdsService.publicForShop", () => {
  const adModel = { aggregate: jest.fn() };
  const shopModel = { findOne: jest.fn() };
  const settingsService = { get: jest.fn() };
  const service = new AdsService(adModel as never, shopModel as never, settingsService as never);

  beforeEach(() => jest.clearAllMocks());

  it("returns an empty list when global ads setting is disabled", async () => {
    shopModel.findOne.mockReturnValue({
      select: () => ({
        lean: () => ({
          exec: async () => ({ _id: "s1", businessType: "KIRANA", businessTypes: ["KIRANA"] }),
        }),
      }),
    });
    settingsService.get.mockResolvedValue({
      ...DEFAULT_PLATFORM_SETTINGS,
      ads: { enabled: false },
    });

    await expect(service.publicForShop("ram-kirana")).resolves.toEqual([]);
    expect(adModel.aggregate).not.toHaveBeenCalled();
  });

  it("queries active ads when global ads setting is enabled", async () => {
    shopModel.findOne.mockReturnValue({
      select: () => ({
        lean: () => ({
          exec: async () => ({ _id: "s1", businessType: "KIRANA", businessTypes: ["KIRANA"] }),
        }),
      }),
    });
    settingsService.get.mockResolvedValue({
      ...DEFAULT_PLATFORM_SETTINGS,
      ads: { enabled: true },
    });
    const mockAds = [{ title: { en: "Ad 1" }, imageUrl: "https://x/a.png", linkUrl: "https://x" }];
    adModel.aggregate.mockReturnValue({ exec: async () => mockAds });

    await expect(service.publicForShop("ram-kirana")).resolves.toEqual(mockAds);
    expect(adModel.aggregate).toHaveBeenCalledTimes(1);
  });
});
