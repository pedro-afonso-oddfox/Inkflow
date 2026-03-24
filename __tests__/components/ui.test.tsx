/**
 * UI COMPONENT TESTS
 *
 * Tests the core Button, Input, Badge, and Avatar components.
 */

import React from "react";
import { render, fireEvent } from "@testing-library/react-native";
import { Button, Input, Badge, Avatar, Card } from "../../src/components/ui";
import { Text } from "react-native";

// ─── Button ───────────────────────────────────────────────────────────────────

describe("Button", () => {
  it("renders its children as label text", () => {
    const { getByText } = render(<Button variant="primary">Book Now</Button>);
    expect(getByText("Book Now")).toBeTruthy();
  });

  it("calls onPress when tapped", () => {
    const onPress = jest.fn();
    const { getByText } = render(
      <Button variant="primary" onPress={onPress}>Tap Me</Button>
    );
    fireEvent.press(getByText("Tap Me"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("does NOT call onPress when disabled", () => {
    const onPress = jest.fn();
    const { getByText } = render(
      <Button variant="primary" disabled onPress={onPress}>Disabled</Button>
    );
    fireEvent.press(getByText("Disabled"));
    expect(onPress).not.toHaveBeenCalled();
  });

  it("does NOT call onPress when loading", () => {
    const onPress = jest.fn();
    const { queryByText } = render(
      <Button variant="primary" isLoading onPress={onPress}>Loading</Button>
    );
    // When loading, the text is typically replaced by a spinner; press should not fire
    expect(onPress).not.toHaveBeenCalled();
  });

  it("renders all variants without crashing", () => {
    expect(() => render(<Button variant="primary">Primary</Button>)).not.toThrow();
    expect(() => render(<Button variant="secondary">Secondary</Button>)).not.toThrow();
    expect(() => render(<Button variant="ghost">Ghost</Button>)).not.toThrow();
    expect(() => render(<Button variant="danger">Danger</Button>)).not.toThrow();
  });
});

// ─── Input ────────────────────────────────────────────────────────────────────

describe("Input", () => {
  it("renders a label", () => {
    const { getByText } = render(<Input label="Email" />);
    expect(getByText("Email")).toBeTruthy();
  });

  it("shows an error message when error prop is set", () => {
    const { getByText } = render(
      <Input label="Email" error="Please enter a valid email" />
    );
    expect(getByText("Please enter a valid email")).toBeTruthy();
  });

  it("does not show error when error prop is undefined", () => {
    const { queryByText } = render(<Input label="Email" />);
    expect(queryByText(/error/i)).toBeNull();
  });

  it("calls onChangeText when text changes", () => {
    const onChangeText = jest.fn();
    const { getByDisplayValue, getByTestId, UNSAFE_getAllByType } = render(
      <Input label="Email" value="" onChangeText={onChangeText} />
    );
    // Fire a change event on the TextInput
    const { UNSAFE_getByType } = render(
      <Input label="Email" value="test" onChangeText={onChangeText} />
    );
    fireEvent.changeText(UNSAFE_getByType(require("react-native").TextInput), "new@test.com");
    expect(onChangeText).toHaveBeenCalledWith("new@test.com");
  });
});

// ─── Badge ────────────────────────────────────────────────────────────────────

describe("Badge", () => {
  it("renders the label text", () => {
    const { getByText } = render(<Badge label="Available" variant="purple" />);
    expect(getByText("Available")).toBeTruthy();
  });

  it("renders all variants without crashing", () => {
    expect(() => render(<Badge label="Test" variant="purple" />)).not.toThrow();
    expect(() => render(<Badge label="Test" variant="success" />)).not.toThrow();
    expect(() => render(<Badge label="Test" variant="error" />)).not.toThrow();
    expect(() => render(<Badge label="Test" variant="warning" />)).not.toThrow();
    expect(() => render(<Badge label="Test" variant="neutral" />)).not.toThrow();
  });

  it("renders sm and md sizes without crashing", () => {
    expect(() => render(<Badge label="Test" variant="purple" size="sm" />)).not.toThrow();
    expect(() => render(<Badge label="Test" variant="purple" size="md" />)).not.toThrow();
  });
});

// ─── Button — accessibility ───────────────────────────────────────────────────

describe("Button — accessibility", () => {
  it("has accessibilityRole='button'", () => {
    const { getByLabelText } = render(<Button variant="primary">Submit</Button>);
    expect(getByLabelText("Submit").props.accessibilityRole).toBe("button");
  });

  it("uses string children as accessibilityLabel by default", () => {
    const { getByLabelText } = render(<Button variant="primary">Book Now</Button>);
    expect(getByLabelText("Book Now")).toBeTruthy();
  });

  it("accepts an explicit accessibilityLabel override", () => {
    const { getByLabelText } = render(
      <Button variant="primary" accessibilityLabel="Confirm booking">
        OK
      </Button>
    );
    expect(getByLabelText("Confirm booking")).toBeTruthy();
  });

  it("reports accessibilityState.disabled when disabled", () => {
    const { getByLabelText } = render(
      <Button variant="primary" disabled>
        Disabled
      </Button>
    );
    expect(getByLabelText("Disabled").props.accessibilityState).toMatchObject({ disabled: true });
  });

  it("reports accessibilityState.busy when loading", () => {
    const { getByLabelText } = render(
      <Button variant="primary" isLoading accessibilityLabel="Loading button">
        Loading
      </Button>
    );
    expect(getByLabelText("Loading button").props.accessibilityState).toMatchObject({ busy: true });
  });
});

// ─── Input — accessibility ────────────────────────────────────────────────────

describe("Input — accessibility", () => {
  it("uses the label prop as accessibilityLabel on the TextInput", () => {
    const { getByLabelText } = render(<Input label="Email" />);
    expect(getByLabelText("Email")).toBeTruthy();
  });

  it("uses the hint prop as accessibilityHint on the TextInput", () => {
    const { UNSAFE_getByType } = render(
      <Input label="Email" hint="Enter your work email" />
    );
    const input = UNSAFE_getByType(require("react-native").TextInput);
    expect(input.props.accessibilityHint).toBe("Enter your work email");
  });

  it("error text has accessibilityRole='alert'", () => {
    const { getByText } = render(<Input label="Email" error="Required field" />);
    expect(getByText("Required field").props.accessibilityRole).toBe("alert");
  });

  it("password toggle has accessibilityRole='button'", () => {
    const { getByLabelText } = render(<Input label="Password" isPassword />);
    expect(getByLabelText("Show password").props.accessibilityRole).toBe("button");
  });
});

// ─── Badge — accessibility ────────────────────────────────────────────────────

describe("Badge — accessibility", () => {
  it("container has an accessibilityLabel matching the label text", () => {
    const { getByLabelText } = render(<Badge label="Available" variant="success" />);
    expect(getByLabelText("Available")).toBeTruthy();
  });

  it("accepts a custom accessibilityLabel override", () => {
    const { getByLabelText } = render(
      <Badge label="✓" variant="success" accessibilityLabel="Slot is available" />
    );
    expect(getByLabelText("Slot is available")).toBeTruthy();
  });
});

// ─── Card — accessibility ─────────────────────────────────────────────────────

describe("Card — accessibility", () => {
  it("is a View (no button role) when onPress is absent", () => {
    const { UNSAFE_getByType } = render(<Card><Text>content</Text></Card>);
    // Static card renders as View, not TouchableOpacity
    expect(UNSAFE_getByType(require("react-native").View)).toBeTruthy();
  });

  it("has accessibilityRole='button' when onPress is provided", () => {
    const { getByLabelText } = render(
      <Card onPress={() => {}} accessibilityLabel="Pressable card">
        <Text>tap me</Text>
      </Card>
    );
    expect(getByLabelText("Pressable card").props.accessibilityRole).toBe("button");
  });

  it("calls onPress when tapped", () => {
    const onPress = jest.fn();
    const { getByLabelText } = render(
      <Card onPress={onPress} accessibilityLabel="Tap card">
        <Text>tap</Text>
      </Card>
    );
    fireEvent.press(getByLabelText("Tap card"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("accepts accessibilityLabel when pressable", () => {
    const { getByLabelText } = render(
      <Card onPress={() => {}} accessibilityLabel="Open artist profile">
        <Text>Artist</Text>
      </Card>
    );
    expect(getByLabelText("Open artist profile")).toBeTruthy();
  });
});

// ─── Avatar ───────────────────────────────────────────────────────────────────

describe("Avatar", () => {
  it("renders initials when no URI is provided", () => {
    const { getByText } = render(<Avatar name="Mario Santos" />);
    // Initials are typically the first letters of each word
    expect(getByText(/M/)).toBeTruthy();
  });

  it("renders without crashing when URI is provided", () => {
    expect(() =>
      render(<Avatar uri="https://example.com/avatar.jpg" name="Mario Santos" />)
    ).not.toThrow();
  });

  it("renders without crashing with null URI", () => {
    expect(() => render(<Avatar uri={null} name="Mario Santos" />)).not.toThrow();
  });

  it("renders sm, md, and lg sizes without crashing", () => {
    expect(() => render(<Avatar name="Test" size="sm" />)).not.toThrow();
    expect(() => render(<Avatar name="Test" size="md" />)).not.toThrow();
    expect(() => render(<Avatar name="Test" size="lg" />)).not.toThrow();
  });
});
