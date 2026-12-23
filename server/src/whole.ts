const MOST = 1_000_000; // bytes: far more than any service has to say

/** A service's answer as text, given up on once it is longer than a sound one could be. */
export async function whole(answer: Response): Promise<string> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of answer.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > MOST) throw new Error(`answered more than ${MOST} bytes`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}
