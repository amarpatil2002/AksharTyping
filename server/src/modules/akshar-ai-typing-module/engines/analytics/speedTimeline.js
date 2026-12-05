export function calculateSpeedTimeline({
  typingEvents = [],
  elapsedSeconds,
  intervalSeconds = 5,
}) {
  if (
    !Number.isFinite(elapsedSeconds) ||
    elapsedSeconds <= 0 ||
    !Number.isFinite(intervalSeconds) ||
    intervalSeconds <= 0
  ) {
    return [];
  }

  const bucketCount = Math.ceil(elapsedSeconds / intervalSeconds);

  const buckets = Array.from({ length: bucketCount }, (_, index) => ({
    interval: index + 1,
    startSeconds: index * intervalSeconds,
    endSeconds: Math.min((index + 1) * intervalSeconds, elapsedSeconds),
    wordsTyped: 0,
  }));

  for (const event of typingEvents) {
    const seconds = event.elapsedMs / 1000;
    const index = Math.floor(seconds / intervalSeconds);

    if (
      Number.isFinite(seconds) &&
      seconds >= 0 &&
      seconds <= elapsedSeconds &&
      index >= 0 &&
      index < buckets.length
    ) {
      buckets[index].wordsTyped += 1;
    }
  }

  return buckets.map((bucket) => {
    const duration = bucket.endSeconds - bucket.startSeconds;

    return {
      interval: bucket.interval,
      startSeconds: bucket.startSeconds,
      endSeconds: bucket.endSeconds,
      wordsTyped: bucket.wordsTyped,
      grossWpm:
        duration > 0
          ? Number(((bucket.wordsTyped / duration) * 60).toFixed(2))
          : 0,
    };
  });
}
