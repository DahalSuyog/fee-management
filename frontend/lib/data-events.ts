"use client";

// Tells every open page (in this tab and in other tabs) that data changed on
// the server, e.g. after a payment, so dashboards and lists refetch instead
// of showing stale totals.

const CHANNEL = "sfm-data-changed";
const EVENT = "sfm:data-changed";

let channel: BroadcastChannel | null = null;
function getChannel() {
  if (typeof BroadcastChannel === "undefined") return null;
  channel ??= new BroadcastChannel(CHANNEL);
  return channel;
}

export function notifyDataChanged() {
  window.dispatchEvent(new Event(EVENT));
  getChannel()?.postMessage("changed");
}

/** Calls `callback` when data changes anywhere. Returns an unsubscribe. */
export function onDataChanged(callback: () => void) {
  const ch = getChannel();
  window.addEventListener(EVENT, callback);
  ch?.addEventListener("message", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    ch?.removeEventListener("message", callback);
  };
}
