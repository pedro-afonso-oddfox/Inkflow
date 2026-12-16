jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn(() => Promise.resolve({ type: "opened" })) }));
jest.mock("@config/i18n", () => ({ __esModule: true, default: { language: "en" } }));

import * as WebBrowser from "expo-web-browser";
import i18n from "@config/i18n";
import { oddfoxUrl, openOddfox } from "../../src/utils/oddfox";

const UTM = "utm_source=inkflow&utm_medium=app&utm_campaign=made_by";

describe("oddfoxUrl", () => {
  it("opens the Portuguese page for pt and pt-BR, the home page otherwise, always with UTM", () => {
    expect(oddfoxUrl("pt")).toBe(`https://oddfox.pt/pt/?${UTM}`);
    expect(oddfoxUrl("pt-BR")).toBe(`https://oddfox.pt/pt/?${UTM}`);
    expect(oddfoxUrl("en")).toBe(`https://oddfox.pt/?${UTM}`);
  });

  it("openOddfox uses the current app language", async () => {
    (i18n as { language: string }).language = "pt";
    await openOddfox();
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(`https://oddfox.pt/pt/?${UTM}`);
  });
});
