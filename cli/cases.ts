// Expected behavior for one-file changes. Never include these labels in model input.
export const cases = [
  {
    from: "v1.7.0",
    to: "v1.8.0",
    expected: ["Payments and checkout"],
    focus: "Reuse the same order ID on a retry.",
  },
  {
    from: "v1.8.0",
    to: "v1.9.0",
    expected: ["Payments and checkout"],
    focus: "Success on attempt four and failure after five.",
  },
  {
    from: "v1.9.0",
    to: "v1.10.0",
    expected: ["Video playback"],
    focus: "Pause the visual stream through an indirect handler.",
  },
  {
    from: "v1.10.0",
    to: "v1.11.0",
    expected: ["Networking", "Authentication", "Payments and checkout"],
    focus: "An expired session affects sign-in and charge requests.",
  },
  {
    from: "v1.11.0",
    to: "v1.12.0",
    expected: [],
    focus: "Receipt output is unchanged.",
  },
  {
    from: "v1.12.0",
    to: "v1.13.0",
    expected: [],
    focus: "An unused string cannot charge a customer.",
  },
];
