"use client";

import { useEffect, useState } from "react";
import { clearAttendance, deleteAttendance, expiredSession, listAttendance, type AttendanceReply, type AttendanceStatus } from "../wishes-client";

const categories: { status: AttendanceStatus; label: string }[] = [
  { status: "attending", label: "سيحضرون" },
  { status: "declined", label: "لن يحضروا" },
  { status: "maybe", label: "ربما يحضرون" },
];

type AttendancePanelProps = {
  token: string;
  onLogout: () => void;
  onSessionExpired: (message: string) => void;
  formatDate: (value: string) => string;
};

export default function AttendancePanel({ token, onLogout, onSessionExpired, formatDate }: AttendancePanelProps) {
  const [requestCount, setRequestCount] = useState(0);
  const [result, setResult] = useState<{ replies: AttendanceReply[]; error?: string } | null>(null);
  const [clearing, setClearing] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void listAttendance(token, controller.signal).then(
      (replies) => {
        if (!controller.signal.aborted) setResult({ replies });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof Error && error.message === expiredSession) {
          onSessionExpired(expiredSession);
          return;
        }
        setResult({ replies: [], error: "تعذر تحميل ردود الحضور. جرّبوا التحديث." });
      },
    );
    return () => controller.abort();
  }, [token, requestCount, onSessionExpired]);

  function refresh() {
    setActionError("");
    setResult(null);
    setRequestCount((current) => current + 1);
  }

  async function removeReply(id: string) {
    if (!result || clearing || deletingId) return;
    if (!window.confirm("حذف ردّ الحضور هذا؟")) return;

    setActionError("");
    setDeletingId(id);
    try {
      await deleteAttendance(token, id);
      setResult({ replies: result.replies.filter((reply) => reply.id !== id) });
    } catch (error) {
      if (error instanceof Error && error.message === expiredSession) {
        onSessionExpired(expiredSession);
        return;
      }
      setActionError(error instanceof Error ? error.message : "تعذر حذف ردّ الحضور.");
    } finally {
      setDeletingId("");
    }
  }

  async function clearReplies() {
    if (!result || result.replies.length === 0 || clearing || deletingId) return;
    if (!window.confirm("مسح كل ردود الحضور؟ ستعود الأعداد إلى صفر.")) return;

    setClearing(true);
    try {
      await clearAttendance(token);
      setResult({ replies: [] });
    } catch (error) {
      if (error instanceof Error && error.message === expiredSession) {
        onSessionExpired(expiredSession);
        return;
      }
      setResult({ replies: result.replies, error: "تعذر مسح ردود الحضور. جرّبوا مرة أخرى." });
    } finally {
      setClearing(false);
    }
  }

  const groups = categories.map((category) => ({
    ...category,
    replies: result?.replies.filter((reply) => reply.status === category.status) ?? [],
  }));

  return (
    <>
      <div className="messages-toolbar">
        <p role="status">{result ? "ردود الحضور" : "جاري تحميل ردود الحضور..."}</p>
        <div>
          <button
            type="button"
            onClick={() => void clearReplies()}
            disabled={!result || Boolean(result.error) || result.replies.length === 0 || clearing || Boolean(deletingId)}
          >
            {clearing ? "جاري المسح..." : "مسح الكل"}
          </button>
          <button type="button" onClick={refresh} disabled={!result || clearing || Boolean(deletingId)}>تحديث</button>
          <button type="button" onClick={onLogout}>خروج</button>
        </div>
      </div>

      {result?.error ? <p className="form-error attendance-list-error" role="alert">{result.error}</p> : null}
      {actionError ? <p className="form-error attendance-list-error" role="alert">{actionError}</p> : null}
      {result && !result.error ? (
        <>
          <dl className="attendance-totals">
            {groups.map(({ status, label, replies }) => (
              <div key={status}>
                <dt>{label}</dt>
                <dd>{replies.length}</dd>
              </div>
            ))}
          </dl>
          {result.replies.length === 0 ? <p className="messages-empty">لم يصل أي رد على الحضور بعد.</p> : null}
          {groups.filter(({ replies }) => replies.length > 0).map(({ status, label, replies }) => (
            <section className="attendance-group" key={status} aria-labelledby={`${status}-title`}>
              <h2 id={`${status}-title`}>{label}</h2>
              <ul className="wish-list">
                {replies.map(({ id, guestName, updatedAt }) => (
                  <li className="wish-item attendance-reply" key={id}>
                    <div className="attendance-reply-person">
                      <strong><bdi>{guestName || "ضيف بدون اسم"}</bdi></strong>
                      <button
                        type="button"
                        onClick={() => void removeReply(id)}
                        disabled={Boolean(deletingId) || clearing}
                        aria-label={`حذف رد ${guestName || "الضيف"}`}
                      >
                        {deletingId === id ? "جاري الحذف..." : "حذف"}
                      </button>
                    </div>
                    <time dateTime={updatedAt}>{formatDate(updatedAt)}</time>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      ) : null}
    </>
  );
}
