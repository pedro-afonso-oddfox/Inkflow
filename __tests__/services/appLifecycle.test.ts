/**
 * App lifecycle: Firestore disconnects a while after the app goes to the
 * background and reconnects on return, to save data and battery.
 */
import { AppState } from "react-native";

const mockDisableNetwork = jest.fn(() => Promise.resolve());
const mockEnableNetwork = jest.fn(() => Promise.resolve());

jest.mock("firebase/firestore", () => ({
  disableNetwork: () => mockDisableNetwork(),
  enableNetwork: () => mockEnableNetwork(),
}));

import { startAppLifecycle, BACKGROUND_DISCONNECT_MS } from "../../src/services/appLifecycle";

describe("startAppLifecycle", () => {
  let emit: (state: string) => void;
  let stop: () => void;

  beforeEach(() => {
    jest.useFakeTimers();
    mockDisableNetwork.mockClear();
    mockEnableNetwork.mockClear();
    (AppState.addEventListener as jest.Mock).mockImplementation((_event, cb) => {
      emit = cb;
      return { remove: jest.fn() };
    });
    stop = startAppLifecycle();
  });

  afterEach(() => {
    stop();
    jest.useRealTimers();
  });

  it("disconnects Firestore only after the grace period in the background", () => {
    emit("background");
    jest.advanceTimersByTime(BACKGROUND_DISCONNECT_MS - 1);
    expect(mockDisableNetwork).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(mockDisableNetwork).toHaveBeenCalledTimes(1);
  });

  it("reconnects when the app comes back", () => {
    emit("background");
    jest.advanceTimersByTime(BACKGROUND_DISCONNECT_MS);
    emit("active");
    expect(mockEnableNetwork).toHaveBeenCalledTimes(1);
  });

  it("does nothing when the user returns within the grace period", () => {
    emit("background");
    jest.advanceTimersByTime(BACKGROUND_DISCONNECT_MS / 2);
    emit("active");
    jest.advanceTimersByTime(BACKGROUND_DISCONNECT_MS);
    expect(mockDisableNetwork).not.toHaveBeenCalled();
    expect(mockEnableNetwork).not.toHaveBeenCalled();
  });

  it("ignores the brief iOS inactive state", () => {
    emit("inactive");
    jest.advanceTimersByTime(BACKGROUND_DISCONNECT_MS * 2);
    expect(mockDisableNetwork).not.toHaveBeenCalled();
  });
});
