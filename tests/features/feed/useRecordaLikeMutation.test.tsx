import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react-native";
import { Pressable, Text } from "react-native";

import { useRecordaLikeMutation } from "@/features/feed/hooks/useRecordaLikeMutation";
import { recordaDetailsQueryKey } from "@/features/feed/queryKeys";
import { feedService } from "@/features/feed/services/feedService";
import type { FeedItem, FeedPage, RecordaDetailResponse } from "@/features/feed/types";

const recordaId = "11111111-1111-4111-8111-111111111111";
let queryClient: QueryClient | undefined;

const FEED_ITEM: FeedItem = {
  author: { profile_picture_url: null, user_id: "user-1", username: "ana" },
  created_at: "2026-01-01T12:00:00Z",
  description: null,
  is_liked: false,
  likes_count: 4,
  media_type: "PHOTO",
  media_url: "/media.jpg",
  recorda_id: recordaId,
  song_artist_name: "Artist",
  song_cover_url: "",
  song_preview_url: null,
  song_title: "Song"
};

const FEED_PAGE: FeedPage = { items: [FEED_ITEM], next_cursor: null };
const FEED_CACHE = { pages: [FEED_PAGE], pageParams: [null] };

function MutationButton() {
  const mutation = useRecordaLikeMutation();

  return (
    <Pressable onPress={() => void mutation.mutateAsync({ isLiked: true, recordaId })}>
      <Text>Like</Text>
    </Pressable>
  );
}

describe("useRecordaLikeMutation", () => {
  afterEach(() => {
    queryClient?.clear();
    queryClient = undefined;
    jest.restoreAllMocks();
  });

  it("updates both feed caches and the detail cache with the server response", async () => {
    queryClient = new QueryClient({
      defaultOptions: {
        mutations: { gcTime: Infinity },
        queries: { gcTime: Infinity, retry: false }
      }
    });
    const setRecordaLike = jest
      .spyOn(feedService, "setRecordaLike")
      .mockResolvedValue({ is_liked: true, likes_count: 5 });
    const detail = {
      author: { avatar_url: null, user_id: "user-1", username: "ana" },
      created_at: FEED_ITEM.created_at,
      deezer_track_id: "track-1",
      description: null,
      is_liked: false,
      likes_count: 4,
      media_type: "PHOTO",
      media_url: FEED_ITEM.media_url,
      recorda_id: recordaId,
      song_artist_name: "Artist",
      song_cover_url: "",
      song_preview_url: null,
      song_title: "Song"
    } satisfies RecordaDetailResponse;
    queryClient.setQueryData(["feed", "general"], FEED_CACHE);
    queryClient.setQueryData(["feed", "following"], FEED_CACHE);
    queryClient.setQueryData(recordaDetailsQueryKey(recordaId), detail);

    render(
      <QueryClientProvider client={queryClient}>
        <MutationButton />
      </QueryClientProvider>
    );
    fireEvent.press(screen.getByText("Like"));

    await waitFor(() => {
      expect(setRecordaLike).toHaveBeenCalledWith(recordaId, true);
      expect(
        queryClient?.getQueryData<typeof FEED_CACHE>(["feed", "general"])?.pages[0].items[0]
      ).toMatchObject({ is_liked: true, likes_count: 5 });
    });
    for (const feed of ["general", "following"]) {
      const data = queryClient.getQueryData<typeof FEED_CACHE>(["feed", feed]);
      expect(data?.pages[0].items[0]).toMatchObject({ is_liked: true, likes_count: 5 });
    }
    expect(
      queryClient.getQueryData<RecordaDetailResponse>(recordaDetailsQueryKey(recordaId))
    ).toMatchObject({
      is_liked: true,
      likes_count: 5
    });
  });
});

it("rolls optimistic likes back in both feeds after a network failure", async () => {
  queryClient = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } }
  });
  const client = queryClient;
  client.setQueryData(["feed", "general"], FEED_CACHE);
  let fail!: (error: Error) => void;
  jest.spyOn(feedService, "setRecordaLike").mockReturnValue(
    new Promise((_resolve, reject) => {
      fail = reject;
    })
  );
  const { result, unmount } = renderHook(() => useRecordaLikeMutation(), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  });
  act(() => result.current.mutate({ recordaId, isLiked: true }));
  await waitFor(() =>
    expect(
      client.getQueryData<typeof FEED_CACHE>(["feed", "general"])?.pages[0].items[0]
    ).toMatchObject({ is_liked: true, likes_count: 5 })
  );
  await act(async () => fail(new Error("offline")));
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(
    client.getQueryData<typeof FEED_CACHE>(["feed", "general"])?.pages[0].items[0]
  ).toMatchObject({ is_liked: false, likes_count: 4 });
  unmount();
  client.clear();
  jest.restoreAllMocks();
});

describe("useRecordaLikeMutation on the timeline (Recordas and trend posts)", () => {
  afterEach(() => {
    queryClient?.clear();
    queryClient = undefined;
    jest.restoreAllMocks();
  });

  function setup() {
    queryClient = new QueryClient({
      defaultOptions: {
        mutations: { gcTime: Infinity },
        queries: { gcTime: Infinity, retry: false }
      }
    });
    const trendEntry = { kind: "TREND_RESPONSE", trend_response: { response_id: "t" } };
    const other = { kind: "RECORDA", recorda: { ...FEED_ITEM, recorda_id: "other" } };
    queryClient.setQueryData(["feed", "timeline", "general"], {
      pageParams: [null],
      pages: [
        {
          items: [{ kind: "RECORDA", recorda: FEED_ITEM }, trendEntry, other],
          next_cursor: null
        }
      ]
    });
    const client = queryClient;
    const read = () =>
      (
        client.getQueryData(["feed", "timeline", "general"]) as {
          pages: { items: { kind: string; recorda?: FeedItem }[] }[];
        }
      ).pages[0].items;
    const { result } = renderHook(() => useRecordaLikeMutation(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      )
    });
    return { read, result, trendEntry, other };
  }

  it("updates the Recorda entry and leaves trend posts and other Recordas alone", async () => {
    jest.spyOn(feedService, "setRecordaLike").mockResolvedValue({ is_liked: true, likes_count: 9 });
    const { read, result, trendEntry, other } = setup();

    await act(async () => {
      await result.current.mutateAsync({ isLiked: true, recordaId });
    });

    expect(read()[0].recorda).toMatchObject({ is_liked: true, likes_count: 9 });
    expect(read()[1]).toBe(trendEntry);
    expect(read()[2]).toBe(other);
  });

  it("rolls the Recorda entry back when the like fails", async () => {
    jest.spyOn(feedService, "setRecordaLike").mockRejectedValue(new Error("offline"));
    const { read, result } = setup();

    await act(async () => {
      await result.current.mutateAsync({ isLiked: true, recordaId }).catch(() => undefined);
    });

    await waitFor(() =>
      expect(read()[0].recorda).toMatchObject({ is_liked: false, likes_count: 4 })
    );
  });
});
