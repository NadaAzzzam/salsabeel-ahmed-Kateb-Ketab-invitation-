import { handleWishes } from "../server.js";
import { blobStore } from "../blob-store.js";

export default function handler(req, res) {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/api/handler") {
    req.url = url.searchParams.get("__wishes_route") || "/";
  }
  return handleWishes(req, res, blobStore);
}
