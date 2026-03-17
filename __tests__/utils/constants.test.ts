import { CHANNEL_LABELS, STYLE_LABELS, STORAGE_PATHS } from "../../src/utils/constants";
import { MessagingChannel, TattooStyle } from "../../src/types/models";

describe("CHANNEL_LABELS", () => {
  it("has a label for every MessagingChannel enum value", () => {
    Object.values(MessagingChannel).forEach((channel) => {
      expect(CHANNEL_LABELS[channel]).toBeDefined();
      expect(typeof CHANNEL_LABELS[channel]).toBe("string");
    });
  });

  it("returns human-readable strings", () => {
    expect(CHANNEL_LABELS[MessagingChannel.IN_APP]).toBe("In-App Chat");
    expect(CHANNEL_LABELS[MessagingChannel.WHATSAPP]).toBe("WhatsApp");
    expect(CHANNEL_LABELS[MessagingChannel.EMAIL]).toBe("Email");
  });
});

describe("STYLE_LABELS", () => {
  it("has a label for every TattooStyle enum value", () => {
    Object.values(TattooStyle).forEach((style) => {
      expect(STYLE_LABELS[style]).toBeDefined();
      expect(typeof STYLE_LABELS[style]).toBe("string");
    });
  });
});

describe("STORAGE_PATHS", () => {
  it("exposes expected storage path helpers", () => {
    expect(STORAGE_PATHS).toBeDefined();
    expect(typeof STORAGE_PATHS).toBe("object");
  });
});
