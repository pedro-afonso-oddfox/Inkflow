import React from "react";
import { render, fireEvent } from "@testing-library/react-native";
import { DatePickerInput } from "../../src/components/ui/DatePickerInput";

const mockDate = new Date(2026, 5, 15); // June 15, 2026

describe("DatePickerInput", () => {
  it("renders the label when provided", () => {
    const { getByText } = render(
      <DatePickerInput label="Start Date" value={undefined} onChange={jest.fn()} />
    );
    expect(getByText("Start Date")).toBeTruthy();
  });

  it("shows placeholder when no value is provided", () => {
    const { getByText } = render(
      <DatePickerInput
        label="Date"
        placeholder="Pick a date"
        value={undefined}
        onChange={jest.fn()}
      />
    );
    expect(getByText("Pick a date")).toBeTruthy();
  });

  it("shows default placeholder when placeholder prop is omitted", () => {
    const { getByText } = render(
      <DatePickerInput value={undefined} onChange={jest.fn()} />
    );
    expect(getByText("Select date")).toBeTruthy();
  });

  it("shows formatted date text when a value is provided", () => {
    const { getByText } = render(
      <DatePickerInput value={mockDate} onChange={jest.fn()} />
    );
    // date-fns format is mocked to return '2023-01-01'
    expect(getByText("2023-01-01")).toBeTruthy();
  });

  it("shows error message when error prop is set", () => {
    const { getByText } = render(
      <DatePickerInput
        value={undefined}
        onChange={jest.fn()}
        error="Date cannot be in the past"
      />
    );
    expect(getByText("Date cannot be in the past")).toBeTruthy();
  });

  it("error text has accessibilityRole='alert'", () => {
    const { getByText } = render(
      <DatePickerInput
        value={undefined}
        onChange={jest.fn()}
        error="Required field"
      />
    );
    expect(getByText("Required field").props.accessibilityRole).toBe("alert");
  });

  it("shows hint when hint prop is set and there is no error", () => {
    const { getByText } = render(
      <DatePickerInput
        value={undefined}
        onChange={jest.fn()}
        hint="Select a future date"
      />
    );
    expect(getByText("Select a future date")).toBeTruthy();
  });

  it("does not show hint when error is also set", () => {
    const { queryByText } = render(
      <DatePickerInput
        value={undefined}
        onChange={jest.fn()}
        hint="Select a future date"
        error="Date is required"
      />
    );
    expect(queryByText("Select a future date")).toBeNull();
  });

  it("opens the iOS modal when the trigger button is tapped", () => {
    const { getByTestId, getByText } = render(
      <DatePickerInput
        testID="date-picker"
        label="Date"
        value={undefined}
        onChange={jest.fn()}
      />
    );
    fireEvent.press(getByTestId("date-picker"));
    expect(getByText("Cancel")).toBeTruthy();
    expect(getByText("Done")).toBeTruthy();
  });

  it("calls onChange with the selected date when iOS Done is tapped", () => {
    const onChange = jest.fn();
    const { getByTestId } = render(
      <DatePickerInput
        testID="date-picker"
        value={mockDate}
        onChange={onChange}
      />
    );
    fireEvent.press(getByTestId("date-picker"));
    fireEvent.press(getByTestId("date-picker-confirm"));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(expect.any(Date));
  });

  it("dismisses the iOS modal when Cancel is tapped", () => {
    const onChange = jest.fn();
    const { getByTestId, getByText, queryByText } = render(
      <DatePickerInput
        testID="date-picker"
        value={undefined}
        onChange={onChange}
      />
    );
    fireEvent.press(getByTestId("date-picker"));
    expect(getByText("Cancel")).toBeTruthy();
    fireEvent.press(getByText("Cancel"));
    expect(queryByText("Done")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("has accessibilityRole='button' on the trigger", () => {
    const { getByTestId } = render(
      <DatePickerInput testID="date-picker" value={undefined} onChange={jest.fn()} />
    );
    expect(getByTestId("date-picker").props.accessibilityRole).toBe("button");
  });

  it("renders without crashing when minimumDate and maximumDate are provided", () => {
    const minDate = new Date(2026, 0, 1);
    const maxDate = new Date(2026, 11, 31);
    expect(() =>
      render(
        <DatePickerInput
          value={undefined}
          onChange={jest.fn()}
          minimumDate={minDate}
          maximumDate={maxDate}
        />
      )
    ).not.toThrow();
  });

  it("renders in datetime mode without crashing", () => {
    expect(() =>
      render(
        <DatePickerInput value={mockDate} onChange={jest.fn()} mode="datetime" />
      )
    ).not.toThrow();
  });
});
