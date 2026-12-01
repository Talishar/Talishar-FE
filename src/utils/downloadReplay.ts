import { BACKEND_URL, URL_END_POINT } from 'appConstants';

// The API is on another origin, so a plain link would neither carry the
// session cookie reliably nor honour the download attribute. Fetch the zip
// and hand it to the browser as a blob instead.
export const downloadReplay = async (replayNumber: number): Promise<void> => {
  const response = await fetch(BACKEND_URL + URL_END_POINT.DOWNLOAD_REPLAY, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ replayNumber })
  });

  if (!response.ok || !response.headers.get('Content-Type')?.includes('zip')) {
    let message: string | undefined;
    try {
      message = (await response.json())?.error;
    } catch {
      // Not JSON; fall back to the caller's generic message.
    }
    throw new Error(message);
  }

  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = `talishar-replay-${replayNumber}.zip`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser a moment to start the download before releasing it.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
