import { describe, expect, test } from "bun:test";
import { renderShareBlock, videoSibling } from "./share.ts";

describe("share block animated images", () => {
  test("a GIF with an MP4 beside it shows the MP4 and keeps the GIF as the download", () => {
    const html = renderShareBlock("post", "https://x.test/n/", "/media/notes/model-layer-infographic.gif", "alt", "1200x1110");
    expect(html).toContain('<video class="share-block__image" autoplay muted loop playsinline');
    expect(html).toContain('src="/media/notes/model-layer-infographic.mp4"');
    expect(html).toContain('href="/media/notes/model-layer-infographic.gif" download');
    expect(html).not.toContain("<img");
  });
  test("a GIF with no MP4 stays an img", () => {
    const html = renderShareBlock("post", "https://x.test/n/", "/media/notes/learn-tour-map-to-harbor.gif", "alt");
    expect(html).toContain("<img");
    expect(videoSibling("/media/notes/nope.gif")).toBeNull();
  });
  test("a path that climbs out of media is refused", () => {
    expect(videoSibling("/media/../package.gif")).toBeNull();
  });
});
