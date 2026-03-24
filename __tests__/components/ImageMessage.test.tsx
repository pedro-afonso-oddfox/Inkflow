/**
 * ImageMessage COMPONENT TESTS
 */

import React from "react";
import { render, fireEvent } from "@testing-library/react-native";
import { ImageMessage } from "../../src/components/messaging/ImageMessage";

// react-native-safe-area-context mock is already provided by jest.setup.js

const TEST_URI = "https://example.com/photo.jpg";

describe("ImageMessage", () => {
  it("renders the thumbnail with the correct testID", () => {
    const { getByTestId } = render(<ImageMessage uri={TEST_URI} />);
    expect(getByTestId("image-message-thumbnail")).toBeTruthy();
  });

  it("renders an Image element with the provided uri", () => {
    const { getByTestId } = render(<ImageMessage uri={TEST_URI} />);
    const img = getByTestId("image-message-img");
    expect(img.props.source).toEqual({ uri: TEST_URI });
  });

  it("modal is NOT visible by default", () => {
    const { queryByTestId } = render(<ImageMessage uri={TEST_URI} />);
    // Modal with visible=false should not render the fullscreen image
    expect(queryByTestId("image-message-fullscreen")).toBeNull();
  });

  it("opens the full-screen modal when thumbnail is tapped", () => {
    const { getByTestId } = render(<ImageMessage uri={TEST_URI} />);
    fireEvent.press(getByTestId("image-message-thumbnail"));
    expect(getByTestId("image-message-fullscreen")).toBeTruthy();
  });

  it("closes the modal when the close button is pressed", () => {
    const { getByTestId, queryByTestId } = render(<ImageMessage uri={TEST_URI} />);
    // Open
    fireEvent.press(getByTestId("image-message-thumbnail"));
    expect(getByTestId("image-message-fullscreen")).toBeTruthy();
    // Close
    fireEvent.press(getByTestId("image-message-close"));
    expect(queryByTestId("image-message-fullscreen")).toBeNull();
  });

  it("fullscreen image uses the same uri", () => {
    const { getByTestId } = render(<ImageMessage uri={TEST_URI} />);
    fireEvent.press(getByTestId("image-message-thumbnail"));
    const fullscreen = getByTestId("image-message-fullscreen");
    expect(fullscreen.props.source).toEqual({ uri: TEST_URI });
  });
});
