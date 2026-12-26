/** Posts JSON to our own server without waiting; failures are ignored. */
export const postBeacon = (url: string, data: unknown) => {
  const body = JSON.stringify(data);
  // sendBeacon survives the page closing; fetch is the fallback.
  const blob = new Blob([body], { type: "application/json" });
  if (navigator.sendBeacon?.(url, blob)) return;
  void fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {});
};
