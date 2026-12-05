import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo, Animated } from "react-native";

import { MarqueeText } from "@/components/ui";

const layout = (width: number) => ({ nativeEvent: { layout: { height: 14, width, x: 0, y: 0 } } });

/** Reports the box's width and the line's natural width, as native layout would. */
function lay(boxWidth: number, textWidth: number) {
  fireEvent(screen.getByTestId("marquee"), "layout", layout(boxWidth));
  fireEvent(
    screen.getByTestId("marquee-measure", { includeHiddenElements: true }),
    "layout",
    layout(textWidth)
  );
}

function renderMarquee() {
  render(<MarqueeText testID="marquee">Uma música com um nome muito comprido</MarqueeText>);
}

describe("MarqueeText", () => {
  let loop: jest.SpyInstance;

  beforeEach(() => {
    loop = jest.spyOn(Animated, "loop");
  });

  afterEach(() => jest.restoreAllMocks());

  it("stays still when the line fits", async () => {
    renderMarquee();
    await act(async () => undefined);
    lay(300, 200);

    expect(loop).not.toHaveBeenCalled();
  });

  it("scrolls back and forth only when the line doesn't fit", async () => {
    renderMarquee();
    await act(async () => undefined);
    lay(100, 260);

    expect(loop).toHaveBeenCalledTimes(1);
  });

  it("stays still, cut short, with Reduce Motion on", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    renderMarquee();
    await act(async () => undefined);
    lay(100, 260);

    expect(loop).not.toHaveBeenCalled();
    expect(
      screen.getAllByText("Uma música com um nome muito comprido")[0].props.numberOfLines
    ).toBe(1);
  });
});
