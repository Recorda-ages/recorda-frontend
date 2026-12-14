import { deezerImageAtSize } from "@/utils/deezerImage";

const MEDIUM =
  "https://cdn-images.dzcdn.net/images/cover/5718f7c81c27e0b2417e2a4c45224f8a/250x250-000000-80-0-0.jpg";

describe("deezerImageAtSize", () => {
  it("asks the Deezer CDN for the large picture", () => {
    expect(deezerImageAtSize(MEDIUM)).toBe(MEDIUM.replace("250x250", "1000x1000"));
    expect(deezerImageAtSize(MEDIUM, 500)).toBe(MEDIUM.replace("250x250", "500x500"));
  });

  it("leaves other URLs and empty values alone", () => {
    expect(deezerImageAtSize("https://cdn.example.com/1.jpg")).toBe(
      "https://cdn.example.com/1.jpg"
    );
    expect(deezerImageAtSize("/media/cover.jpg")).toBe("/media/cover.jpg");
    expect(deezerImageAtSize(null)).toBeNull();
    expect(deezerImageAtSize("")).toBe("");
  });
});
