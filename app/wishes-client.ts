export type GuestWish = {
  id: string;
  guestName: string;
  message: string;
  createdAt: string;
  published: boolean;
};

export type AttendanceStatus = "attending" | "declined" | "maybe";

export type AttendanceReply = {
  id: string;
  guestName: string | null;
  status: AttendanceStatus;
  updatedAt: string;
};

const wishesEndpoint = (
  process.env.NEXT_PUBLIC_WISHES_ENDPOINT ||
  "https://salsabeel-ahmed-wishes.vercel.app/api/wishes"
).replace(/\/$/, "");
const publishedWishesEndpoint = `${wishesEndpoint}/published`;
const attendanceEndpoint = `${wishesEndpoint}/attendance`;
const sessionName = "salsabeel-wishes-session";
const wrongLogin = "اسم المستخدم أو كلمة المرور غير صحيحة.";
export const expiredSession = "انتهت الجلسة. سجّلوا الدخول مرة أخرى.";

async function readError(response: Response, fallback: string) {
  try {
    const body = (await response.json()) as { error?: string };
    return body.error || fallback;
  } catch {
    return fallback;
  }
}

export function signOut() {
  sessionStorage.removeItem(sessionName);
}

export function restoreSession() {
  return sessionStorage.getItem(sessionName);
}

export async function signIn(username: string, password: string) {
  let response: Response;
  try {
    response = await fetch(`${wishesEndpoint}/login`, {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: username.trim(), password }),
    });
  } catch {
    throw new Error("تعذر تسجيل الدخول.");
  }

  if (!response.ok) {
    throw new Error(response.status === 401 ? wrongLogin : await readError(response, "تعذر تسجيل الدخول."));
  }

  const body = (await response.json()) as { token?: string };
  if (!body.token) throw new Error("تعذر تسجيل الدخول.");
  sessionStorage.setItem(sessionName, body.token);
  return body.token;
}

export async function listWishes(token: string) {
  let response: Response;
  try {
    response = await fetch(wishesEndpoint, {
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new Error("تعذر تحميل الرسائل.");
  }

  if (response.status === 401) {
    signOut();
    throw new Error("انتهت الجلسة. سجّلوا الدخول مرة أخرى.");
  }
  if (!response.ok) throw new Error(await readError(response, "تعذر تحميل الرسائل."));

  const body = (await response.json()) as { wishes?: Omit<GuestWish, "published">[] };
  const adminWishes = Array.isArray(body.wishes) ? body.wishes : [];
  let publishedIds = new Set<string>();
  try {
    publishedIds = new Set((await listPublishedWishes()).map((wish) => wish.id));
  } catch {
    // The inbox stays usable even if the optional public list is unavailable.
  }
  return adminWishes.map((wish) => ({
    ...wish,
    published: publishedIds.has(wish.id),
  }));
}

export async function listPublishedWishes() {
  let response: Response;
  try {
    response = await fetch(publishedWishesEndpoint, {
      cache: "no-store",
    });
  } catch {
    throw new Error("تعذر تحميل الرسائل المنشورة.");
  }

  if (!response.ok) {
    throw new Error(await readError(response, "تعذر تحميل الرسائل المنشورة."));
  }

  const body = (await response.json()) as { wishes?: GuestWish[] };
  return Array.isArray(body.wishes) ? body.wishes : [];
}

export async function saveWish(guestName: string, message: string, requestId?: string) {
  const response = await fetch(wishesEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ guestName, message, requestId }),
  });

  if (!response.ok) throw new Error(await readError(response, "تعذر إرسال الرسالة."));
}

export async function saveAttendance(reply: Pick<AttendanceReply, "id" | "guestName" | "status">) {
  const response = await fetch(attendanceEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(reply),
  });

  if (!response.ok) {
    throw new Error(await readError(response, "تعذر إرسال ردّكم. جرّبوا مرة أخرى."));
  }
}

export async function deleteAttendance(token: string, id: string) {
  let response: Response;
  try {
    response = await fetch(attendanceEndpoint, {
      method: "DELETE",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ id }),
    });
  } catch {
    throw new Error("تعذر حذف ردّ الحضور.");
  }

  if (response.status === 401) {
    signOut();
    throw new Error(expiredSession);
  }
  if (!response.ok) throw new Error(await readError(response, "تعذر حذف ردّ الحضور."));
}

export async function clearAttendance(token: string) {
  let response: Response;
  try {
    response = await fetch(attendanceEndpoint, {
      method: "DELETE",
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new Error("تعذر مسح ردود الحضور.");
  }

  if (response.status === 401) {
    signOut();
    throw new Error(expiredSession);
  }
  if (!response.ok) throw new Error(await readError(response, "تعذر مسح ردود الحضور."));
}

export async function listAttendance(token: string, signal: AbortSignal) {
  const response = await fetch(attendanceEndpoint, {
    cache: "no-store",
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });

  if (response.status === 401) throw new Error(expiredSession);
  if (!response.ok) throw new Error("تعذر تحميل ردود الحضور.");

  const body = (await response.json()) as { replies?: AttendanceReply[] };
  if (!Array.isArray(body.replies)) throw new Error("تعذر تحميل ردود الحضور.");
  return body.replies;
}

export async function setWishesPublished(token: string, ids: string[], published: boolean) {
  let response: Response;
  try {
    response = await fetch(publishedWishesEndpoint, {
      method: "PATCH",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ ids, published }),
    });
  } catch {
    throw new Error("تعذر تحديث حالة النشر.");
  }

  if (response.status === 401) {
    signOut();
    throw new Error("انتهت الجلسة. سجّلوا الدخول مرة أخرى.");
  }
  if (!response.ok) throw new Error(await readError(response, "تعذر تحديث حالة النشر."));
}

export async function deleteWish(token: string, id: string) {
  let response: Response;
  try {
    response = await fetch(wishesEndpoint, {
      method: "DELETE",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ id }),
    });
  } catch {
    throw new Error("تعذر حذف الرسالة.");
  }

  if (!response.ok) throw new Error(await readError(response, "تعذر حذف الرسالة."));

  try {
    await setWishesPublished(token, [id], false);
  } catch {
    // The source deletion succeeded; a temporary publication cleanup failure
    // should not make the admin think the deletion itself failed.
  }
}
