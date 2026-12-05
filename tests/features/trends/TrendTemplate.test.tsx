import { fireEvent, render, screen } from "@testing-library/react-native";
import { I18nextProvider } from "react-i18next";

import { ThemeChip } from "@/features/daily-theme";
import {
  type TemplateItem,
  TrendTemplate,
  templateHeight
} from "@/features/trends/components/TrendTemplate";
import type { TrendKind, TrendLayout, TrendTheme } from "@/features/trends/types";
import { i18n } from "@/i18n";

const item = (n: number, overrides: Partial<NonNullable<TemplateItem>> = {}): TemplateItem => ({
  imageUrl: `https://cdn.example.com/${n}.jpg`,
  itemType: "ALBUM",
  subtitle: `Artist ${n}`,
  title: `Album ${n}`,
  ...overrides
});

function renderTemplate(props: {
  itemCount: number;
  itemType?: TrendKind;
  items: TemplateItem[];
  layout: TrendLayout;
  theme?: TrendTheme;
}) {
  return render(
    <TrendTemplate
      itemType={props.itemType ?? "ALBUM"}
      theme={props.theme ?? "DARK"}
      title="Meu top"
      width={180}
      {...props}
    />
  );
}

describe("TrendTemplate", () => {
  it("is 9:16 at any width", () => {
    expect(templateHeight(180)).toBe(320);
    renderTemplate({ itemCount: 1, items: [item(1)], layout: "HERO" });
    expect(screen.getByTestId("trend-template")).toHaveStyle({ height: 320, width: 180 });
  });

  it("puts one item in the spotlight, with its title and subtitle", () => {
    renderTemplate({ itemCount: 1, items: [item(1)], layout: "HERO", theme: "PAPER" });
    expect(screen.getByLabelText("Meu top")).toBeTruthy();
    expect(screen.getByText("Album 1")).toBeTruthy();
    expect(screen.getByText("Artist 1")).toBeTruthy();
  });

  it("shows an empty spotlight while building", () => {
    renderTemplate({ itemCount: 1, itemType: "ARTIST", items: [null], layout: "HERO" });
    expect(screen.queryByText("Album 1")).toBeNull();
  });

  it.each([3, 5, 6])("numbers a list of %s, leaving open slots empty", (count) => {
    const items = [item(1), item(2, { imageUrl: null, subtitle: null }), null];
    renderTemplate({ itemCount: count, items, layout: "LIST", theme: "COVER" });

    expect(screen.getByText("Album 1")).toBeTruthy();
    expect(screen.getByText("Album 2")).toBeTruthy();
    expect(screen.queryByText("Artist 2")).toBeNull();
    for (let n = 1; n <= count; n++)
      expect(screen.getAllByText(String(n)).length).toBeGreaterThan(0);
  });

  it.each([4, 6])("lays %s items in a grid with numbered empty cells", (count) => {
    renderTemplate({
      itemCount: count,
      itemType: "ARTIST",
      items: [item(1, { itemType: "ARTIST" }), null],
      layout: "GRID",
      theme: "COVER"
    });
    expect(screen.getByText("Meu top")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.getByText(String(count))).toBeTruthy();
  });

  it("names the app only in the invite on the exported image, not in the corner", () => {
    const { rerender } = renderTemplate({ itemCount: 1, items: [item(1)], layout: "HERO" });
    expect(screen.getByText("recorda.")).toBeTruthy();

    rerender(
      <TrendTemplate
        invite={{ after: "e faça o seu", before: "Baixe o" }}
        itemCount={1}
        itemType="ALBUM"
        items={[item(1)]}
        layout="HERO"
        theme="DARK"
        title="Meu top"
        width={180}
      />
    );
    expect(screen.getByTestId("trend-template-invite")).toBeTruthy();
    expect(screen.getAllByText(/recorda\./)).toHaveLength(1);
  });

  it("falls back to a layout the count allows", () => {
    // Three items can't be a grid: it's drawn as the list.
    renderTemplate({ itemCount: 3, items: [item(1), item(2), item(3)], layout: "GRID" });
    expect(screen.getByText("Album 3")).toBeTruthy();
    expect(screen.getByText("Artist 3")).toBeTruthy();
  });

  it("uses the plain background on a cover theme without images", () => {
    renderTemplate({ itemCount: 3, items: [null, null, null], layout: "LIST", theme: "COVER" });
    expect(screen.getByText("Meu top")).toBeTruthy();
  });
});

describe("ThemeChip", () => {
  const renderChip = (ui: React.ReactElement) =>
    render(<I18nextProvider i18n={i18n}>{ui}</I18nextProvider>);

  it("is a plain label on cards", () => {
    renderChip(<ThemeChip testID="chip" title="Música de viagem" />);
    expect(screen.getByLabelText("Tema do dia: Música de viagem")).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.getByText("· Música de viagem")).toBeTruthy();
  });

  it("is a checkbox in the composer", () => {
    const onToggle = jest.fn();
    const { rerender } = renderChip(
      <ThemeChip onToggle={onToggle} selected title="Música de viagem" />
    );
    expect(screen.getByRole("checkbox")).toBeChecked();
    fireEvent.press(screen.getByRole("checkbox"));
    expect(onToggle).toHaveBeenCalled();

    rerender(
      <I18nextProvider i18n={i18n}>
        <ThemeChip onToggle={onToggle} selected={false} title="Música de viagem" />
      </I18nextProvider>
    );
    expect(screen.getByRole("checkbox")).not.toBeChecked();
  });
});
