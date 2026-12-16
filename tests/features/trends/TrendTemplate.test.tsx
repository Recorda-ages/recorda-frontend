import { fireEvent, render, screen } from "@testing-library/react-native";
import { I18nextProvider } from "react-i18next";
import { StyleSheet } from "react-native";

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
  showNames?: boolean;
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

  it.each(["HERO", "LIST"] as const)("can leave only the pictures in the %s layout", (layout) => {
    const count = layout === "HERO" ? 1 : 3;
    const items = Array.from({ length: count }, (_, i) => item(i + 1));
    renderTemplate({ itemCount: count, items, layout, showNames: false });
    expect(screen.queryByText("Album 1")).toBeNull();
    expect(screen.queryByText("Artist 1")).toBeNull();
    expect(screen.getByLabelText("Meu top")).toBeTruthy();
  });

  it("names each picture of the grid, and only when asked", () => {
    const artist = (n: number) =>
      item(n, { itemType: "ARTIST", subtitle: null, title: `Artist ${n}` });
    const items = [artist(1), artist(2), artist(3), artist(4)];
    const { rerender } = renderTemplate({
      itemCount: 4,
      itemType: "ARTIST",
      items,
      layout: "GRID"
    });
    expect(screen.getAllByTestId("trend-template-grid-caption")).toHaveLength(4);
    expect(screen.getByText("Artist 3")).toBeTruthy();

    rerender(
      <TrendTemplate
        itemCount={4}
        itemType="ARTIST"
        items={items}
        layout="GRID"
        showNames={false}
        theme="DARK"
        title="Meu top"
        width={180}
      />
    );
    expect(screen.queryByTestId("trend-template-grid-caption")).toBeNull();
    expect(screen.queryByText("Artist 3")).toBeNull();
  });

  it.each(["HERO", "LIST", "GRID"] as const)(
    "draws artists square, like albums, in the %s layout",
    (layout) => {
      const artist = (n: number) => item(n, { itemType: "ARTIST", title: `Artist ${n}` });
      const { UNSAFE_root } = renderTemplate({
        itemCount: 4,
        itemType: "ARTIST",
        items: [artist(1), artist(2), artist(3), artist(4)],
        layout
      });
      const pictures = UNSAFE_root.findAll(
        (node: { props: { source?: unknown } }) =>
          typeof node.props.source === "string" && node.props.source.includes("cdn.example.com")
      );
      expect(pictures.length).toBeGreaterThan(0);
      for (const picture of pictures) {
        const style = StyleSheet.flatten(picture.props.style) ?? {};
        expect(style.borderRadius ?? 0).toBeLessThanOrEqual(8);
      }
    }
  );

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

  it.each(["HERO", "LIST", "GRID"] as const)(
    "names the app once, in the invite at the bottom, on the %s layout",
    (layout) => {
      renderTemplate({
        itemCount: layout === "HERO" ? 1 : 6,
        items: Array.from({ length: layout === "HERO" ? 1 : 6 }, (_, n) => item(n + 1)),
        layout
      });
      expect(screen.getByTestId("trend-template-invite")).toBeTruthy();
      expect(screen.getAllByText(/recorda\./)).toHaveLength(1);
    }
  );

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
