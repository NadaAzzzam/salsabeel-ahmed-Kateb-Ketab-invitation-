import { BlobPreconditionFailedError, get, put } from "@vercel/blob";

const options = { access: "private" };

async function read(name) {
  // A compressed response carries a weak ETag (W/"..."), which ifMatch never
  // accepts, so every save would fail. Ask for the file as it is stored.
  const result = await get(`${name}.json`, {
    ...options,
    useCache: false,
    headers: { "accept-encoding": "identity" },
  });
  if (!result) return { entries: [] };
  const entries = await new Response(result.stream).json();
  if (!Array.isArray(entries)) throw new Error(`Invalid ${name} data`);
  return { entries, etag: result.blob.etag.replace(/^W\//, "") };
}

export const blobStore = {
  async read(name) {
    return (await read(name)).entries;
  },
  async update(name, mutate) {
    for (let attempt = 0; attempt < 6; attempt++) {
      const current = await read(name);
      const { entries, value } = mutate(current.entries);
      if (entries === undefined) return value;

      try {
        await put(`${name}.json`, JSON.stringify(entries), {
          ...options,
          contentType: "application/json",
          allowOverwrite: current.etag !== undefined,
          ifMatch: current.etag,
        });
        return value;
      } catch (error) {
        if (error instanceof BlobPreconditionFailedError) continue;
        if (current.etag === undefined && (await read(name)).etag !== undefined) continue;
        console.error(`Saving ${name} failed:`, error);
        throw error;
      }
    }
    console.error(`Saving ${name} failed: the file's ETag never matched`);
    throw new Error(`Too many concurrent updates to ${name}`);
  },
};
