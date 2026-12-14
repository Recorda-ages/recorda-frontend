import { fireEvent, render, screen } from "@testing-library/react-native";
import { I18nextProvider } from "react-i18next";

import { FittedCaption } from "@/features/feed/components/FittedCaption";
import { captionLines } from "@/features/feed/components/RecordaCard";
import { i18n } from "@/i18n";

const TEXT = "primeira vez vendo ao vivo e eu juro que chorei do começo ao fim";
const LINES = ["primeira vez vendo ", "ao vivo e eu juro ", "que chorei do ", "começo ao fim"];

function renderCaption(maxLines: number, onExpand = jest.fn()) {
  render(
    <I18nextProvider i18n={i18n}>
      <FittedCaption
        maxLines={maxLines}
        onExpand={onExpand}
        style={{ fontSize: 14, lineHeight: 20 }}
        testID="caption"
        text={TEXT}
      />
    </I18nextProvider>
  );
  return onExpand;
}

/** The hidden copy that measures where the text breaks. */
function layOut(lines: string[]) {
  const measure = screen
    .getAllByText(TEXT, { includeHiddenElements: true })
    .find((node) => node.props.testID === undefined);
  fireEvent(measure!, "textLayout", { nativeEvent: { lines: lines.map((text) => ({ text })) } });
}

beforeEach(async () => {
  await i18n.changeLanguage("pt-BR");
});

describe("FittedCaption", () => {
  it("cuts by line count until the text is measured", () => {
    renderCaption(2);

    expect(screen.getByTestId("caption").props.numberOfLines).toBe(2);
  });

  it("shows the whole text, with no 'mais', when it fits", () => {
    renderCaption(4);
    layOut(LINES);

    expect(screen.getByTestId("caption").props.numberOfLines).toBeUndefined();
    expect(screen.queryByText("mais")).toBeNull();
  });

  it("fills the lines it has and ends in '… mais' when the text is longer", () => {
    const onExpand = renderCaption(2);
    layOut(LINES);

    const caption = screen.getByTestId("caption");
    expect(caption).toHaveTextContent(/^primeira vez vendo ao vivo… mais$/);
    expect(caption.props.accessibilityLabel).toBe(TEXT);
    fireEvent.press(screen.getByText("mais"));
    expect(onExpand).toHaveBeenCalled();
  });
});

describe("captionLines", () => {
  it("gives the caption the comment's room when there is no comment", () => {
    expect(captionLines(true)).toBe(2);
    expect(captionLines(false)).toBe(4);
  });
});
