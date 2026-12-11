// Source (private repo): frontend/lib/api/hooks/posts.ts (excerpt)
// What: loads thumbnails for imported posts only as their cards scroll into view.
// Why it's interesting: batches IDs, dedupes in-flight requests and keeps results for four minutes.

// … imports of React, SWR, query keys and the generated API client

/** The previews endpoint takes at most this many post ids per request. */
export const POST_PREVIEW_BATCH = 24;

/** Sorted, unique ids of imported posts, in requests of at most 24. */
export function previewBatches(
  posts: readonly Pick<PostResponseDto, "id" | "origin">[],
) {
  const ids = [
    ...new Set(
      posts.filter((post) => post.origin === "imported").map((post) => post.id),
    ),
  ].sort((a, b) => a - b);
  const batches: number[][] = [];
  for (let i = 0; i < ids.length; i += POST_PREVIEW_BATCH)
    batches.push(ids.slice(i, i + POST_PREVIEW_BATCH));
  return { ids, batches };
}

/**
 * Observe imported cards, then batch visible IDs. Previously attempted
 * cards retain the four-minute dedupe window as more cards enter the viewport.
 * Failed requests keep the existing fallback UI.
 */
export const usePostPreviews = (
  posts: readonly Pick<PostResponseDto, "id" | "origin">[],
) => {
  const eligibleKey = previewBatches(posts).ids.join(",");
  const eligible = useMemo(
    () => (eligibleKey ? eligibleKey.split(",").map(Number) : []),
    [eligibleKey],
  );
  const elements = useRef(new Map<number, HTMLElement>());
  const observer = useRef<IntersectionObserver | null>(null);
  const [seen, setSeen] = useState<ReadonlySet<number>>(new Set());
  const attempted = useRef(
    new Map<
      number,
      { at: number; item?: PostPreviewItemDto; pending?: Promise<void> }
    >(),
  );
  const refs = useMemo(
    () =>
      new Map(
        eligible.map((id) => [
          id,
          ((node) => {
            const previous = elements.current.get(id);
            if (previous) observer.current?.unobserve(previous);
            if (node) {
              elements.current.set(id, node);
              observer.current?.observe(node);
            } else {
              elements.current.delete(id);
            }
          }) satisfies RefCallback<HTMLElement>,
        ]),
      ),
    [eligible],
  );

  useEffect(() => {
    const allowed = new Set(eligible);
    for (const id of attempted.current.keys())
      if (!allowed.has(id)) attempted.current.delete(id);
    if (typeof IntersectionObserver === "undefined") return;
    const pending = new Map<number, boolean>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const current = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        for (const [id, node] of elements.current) {
          if (node === entry.target && allowed.has(id))
            pending.set(id, entry.isIntersecting);
        }
      }
      if (pending.size && timer === undefined) {
        // Coalesce observer notifications into the endpoint's 24-ID batches.
        timer = setTimeout(() => {
          const newlySeen = [...pending];
          pending.clear();
          setSeen((previous) => {
            const visible = new Set(previous);
            for (const [id, intersects] of newlySeen) {
              if (intersects) visible.add(id);
              else visible.delete(id);
            }
            return visible;
          });
          timer = undefined;
        }, 20);
      }
    });
    observer.current = current;
    for (const node of elements.current.values()) current.observe(node);
    return () => {
      clearTimeout(timer);
      current.disconnect();
      observer.current = null;
    };
  }, [eligible]);

  const ids = useMemo(
    () => eligible.filter((id) => seen.has(id)),
    [eligible, seen],
  );
  const key = ids.length ? queryKeys.posts.previews(ids) : null;
  const query = useSWR<PostPreviewItemDto[], ApiError>(
    key,
    async () => {
      const now = Date.now();
      const pending = ids.filter((id) => {
        const previous = attempted.current.get(id);
        return !previous || now - previous.at >= 4 * 60 * 1000;
      });
      for (const id of pending) attempted.current.set(id, { at: now });
      const batches = previewBatches(
        pending.map((id) => ({ id, origin: "imported" })),
      );
      for (const postIds of batches.batches) {
        const request = (async () => {
          const response = await unwrapApiResponse<PostPreviewsResponseDto>(
            () => postPreviewsControllerGetPreviews({ postIds }),
          );
          for (const item of response.items)
            if (
              postIds.includes(item.postId) &&
              attempted.current.get(item.postId)?.at === now
            )
              attempted.current.set(item.postId, { at: now, item });
        })().catch(() => undefined);
        for (const id of postIds)
          attempted.current.set(id, { at: now, pending: request });
      }
      // A later viewport batch must also await pictures already in flight.
      await Promise.all(ids.map((id) => attempted.current.get(id)?.pending));
      return ids.flatMap((id) => {
        const item = attempted.current.get(id)?.item;
        return item ? [item] : [];
      });
    },
    {
      dedupingInterval: 4 * 60 * 1000,
      shouldRetryOnError: false,
      revalidateOnReconnect: false,
      keepPreviousData: true,
    },
  );
  const previews = useMemo(
    () => new Map((query.data ?? []).map((item) => [item.postId, item])),
    [query.data],
  );
  return { previews, previewRef: (id: number) => refs.get(id) };
};
