import { BlobPreconditionFailedError, get, put } from "@vercel/blob";

const options = { access: "private" };

async function read(name) {
  const result = await get(`${name}.json`, { ...options, useCache: false });
  if (!result) return { entries: [] };
  const entries = await new Response(result.stream).json();
  if (!Array.isArray(entries)) throw new Error(`Invalid ${name} data`);
  return { entries, etag: result.blob.etag };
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
        throw error;
      }
    }
    throw new Error(`Too many concurrent updates to ${name}`);
  },
};
