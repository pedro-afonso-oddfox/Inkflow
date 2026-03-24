/**
 * TypingIndicator COMPONENT TESTS
 */

import React from "react";
import { render } from "@testing-library/react-native";
import { TypingIndicator } from "../../src/components/messaging/TypingIndicator";

describe("TypingIndicator", () => {
  it("renders nothing when visible=false", () => {
    const { queryByTestId } = render(<TypingIndicator visible={false} />);
    expect(queryByTestId("typing-indicator")).toBeNull();
  });

  it("renders the indicator container when visible=true", () => {
    const { getByTestId } = render(<TypingIndicator visible={true} />);
    expect(getByTestId("typing-indicator")).toBeTruthy();
  });

  it("renders three animated dot elements when visible", () => {
    const { getByTestId, UNSAFE_getAllByType } = render(
      <TypingIndicator visible={true} />
    );
    expect(getByTestId("typing-indicator")).toBeTruthy();
    // Each Dot renders an Animated.View — the mock maps it to the string 'Animated.View'
    const dots = UNSAFE_getAllByType("Animated.View" as any);
    expect(dots.length).toBe(3);
  });

  it("hides when visible changes from true to false", () => {
    const { queryByTestId, rerender } = render(<TypingIndicator visible={true} />);
    expect(queryByTestId("typing-indicator")).not.toBeNull();

    rerender(<TypingIndicator visible={false} />);
    expect(queryByTestId("typing-indicator")).toBeNull();
  });

  it("shows when visible changes from false to true", () => {
    const { queryByTestId, rerender } = render(<TypingIndicator visible={false} />);
    expect(queryByTestId("typing-indicator")).toBeNull();

    rerender(<TypingIndicator visible={true} />);
    expect(queryByTestId("typing-indicator")).not.toBeNull();
  });
});
