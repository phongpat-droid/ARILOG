"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";

interface Account {
  uid: string;
  email: string;
  name: string;
  tier: string;
  trialEndsAt: string | null;
  createdAt: string | null;
  scans: { month: string; count: number } | null;
  hasStripe: boolean;
}
interface Code { code: string; active: boolean; used: number; max: number }
interface Audit { id: string; admin: string; action: string; target: string; detail: string; at: string }

const card = "rounded-2xl bg-white border border-slate-200 p-4 shadow-sm";
const input = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";
const button =
  "rounded-lg bg-[#0b1215] text-white px-3 py-2 text-xs font-bold disabled:opacity-50";

export default function AdminPage() {
  const { firebaseUser, loading, getIdToken } = useAuth();
  const { t, lang, setLang, format } = useI18n();
  const [state, setState] = useState<"loading" | "ok" | "denied">("loading");
  const [users, setUsers] = useState<Account[]>([]);
  const [codes, setCodes] = useState<Code[]>([]);
  const [audit, setAudit] = useState<Audit[]>([]);
  const [email, setEmail] = useState("");
  const [query, setQuery] = useState("");
  const [days, setDays] = useState(7);
  const [newCode, setNewCode] = useState("");
  const [maxUses, setMaxUses] = useState(1);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const call = useCallback(
    async (path: string, body?: unknown) => {
      const token = await getIdToken();
      const res = await fetch(path, {
        method: body ? "POST" : "GET",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!res.ok) throw new Error(String(res.status));
      return res.json();
    },
    [getIdToken]
  );

  const load = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([
        call(`/api/admin/users?email=${encodeURIComponent(query)}`),
        call("/api/admin/codes"),
      ]);
      setUsers(a.users);
      setCodes(b.codes);
      setAudit(b.audit);
      setState("ok");
    } catch (err) {
      if (err instanceof Error && err.message === "403") setState("denied");
      else {
        setState("ok");
        setMessage("failed");
      }
    }
  }, [call, query]);

  useEffect(() => {
    if (firebaseUser) void load();
  }, [firebaseUser, load]);

  async function change(path: string, body: unknown, question?: string) {
    if (question && !window.confirm(question)) return;
    setBusy(true);
    setMessage("");
    try {
      await call(path, body);
      setMessage("saved");
      await load();
    } catch {
      setMessage("failed");
    } finally {
      setBusy(false);
    }
  }

  const date = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString(lang === "th" ? "th-TH" : "en-GB") : "-";
  const month = new Date().toISOString().slice(0, 7);

  let notice = "";
  if (loading) notice = t.common.loading;
  else if (!firebaseUser) notice = t.admin.signIn;
  else if (state === "loading") notice = t.common.loading;
  else if (state === "denied") notice = t.admin.notAdmin;

  return (
    <main className="min-h-dvh bg-[#e2ecef] text-slate-900 p-4">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl font-black">ARILOG · {t.admin.title}</h1>
          <div className="flex items-center gap-3 text-xs font-bold">
            <button type="button" onClick={() => setLang(lang === "en" ? "th" : "en")}>
              {lang === "en" ? "TH" : "EN"}
            </button>
            <Link href={firebaseUser ? "/today" : "/login"} className="underline">
              {t.admin.back}
            </Link>
          </div>
        </div>

        {notice ? (
          <p className={card}>{notice}</p>
        ) : (
          <>
            {message && (
              <p role="status" className={card}>
                {message === "saved" ? t.admin.saved : t.admin.failed}
              </p>
            )}

            <section className={`${card} space-y-3`}>
              <h2 className="font-extrabold">{t.admin.users}</h2>
              <form
                className="flex flex-wrap gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  setQuery(email.trim());
                }}
              >
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.admin.searchPlaceholder}
                  className={`${input} flex-1 min-w-0`}
                />
                <button type="submit" className={button}>{t.admin.search}</button>
                <button
                  type="button"
                  className={button}
                  onClick={() => {
                    setEmail("");
                    setQuery("");
                  }}
                >
                  {t.admin.newest}
                </button>
              </form>
              <label className="flex items-center gap-2 text-sm">
                {t.admin.days}
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                  className={`${input} w-20`}
                />
              </label>
              {users.length === 0 && <p className="text-sm">{t.admin.none}</p>}
              {users.map((user) => (
                <div key={user.uid} className="border-t border-slate-200 pt-3 text-sm">
                  <p className="font-bold break-all">
                    {user.email || user.uid} · {user.tier}
                  </p>
                  <p className="text-slate-600">
                    {user.name} · {t.admin.joined} {date(user.createdAt)} · {t.admin.trialEnds}{" "}
                    {date(user.trialEndsAt)} · {t.admin.scans}{" "}
                    {user.scans?.month === month ? user.scans.count : 0}
                  </p>
                  <div className="mt-2">
                    {(user.tier === "trial" || user.tier === "free") && (
                      <button
                        type="button"
                        disabled={busy}
                        className={button}
                        onClick={() =>
                          change(
                            "/api/admin/users",
                            { uid: user.uid, action: "extend_trial", days },
                            format(t.admin.confirmExtend, { days, email: user.email })
                          )
                        }
                      >
                        {t.admin.extend}
                      </button>
                    )}
                    {user.tier === "lifetime_vip" && (
                      <button
                        type="button"
                        disabled={busy}
                        className={button}
                        onClick={() =>
                          change(
                            "/api/admin/users",
                            { uid: user.uid, action: "revoke_vip" },
                            [
                              format(t.admin.confirmRevoke, { email: user.email }),
                              user.hasStripe ? t.admin.stripeWarning : "",
                            ].join("\n")
                          )
                        }
                      >
                        {t.admin.revoke}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </section>

            <section className={`${card} space-y-3`}>
              <h2 className="font-extrabold">{t.admin.codes}</h2>
              <form
                className="flex flex-wrap items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void change("/api/admin/codes", { action: "create", code: newCode, max: maxUses });
                }}
              >
                <input
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  placeholder={t.admin.newCode}
                  className={`${input} flex-1 min-w-0 uppercase`}
                />
                <label className="flex items-center gap-2 text-sm">
                  {t.admin.maxUses}
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={maxUses}
                    onChange={(e) => setMaxUses(Number(e.target.value))}
                    className={`${input} w-20`}
                  />
                </label>
                <button type="submit" disabled={busy} className={button}>{t.admin.create}</button>
              </form>
              {codes.map((c) => (
                <div
                  key={c.code}
                  className="flex items-center justify-between gap-2 border-t border-slate-200 pt-3 text-sm"
                >
                  <span className="break-all">
                    <strong>{c.code}</strong> · {format(t.admin.used, { used: c.used, max: c.max })} ·{" "}
                    {c.active ? t.admin.on : t.admin.off}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    className={button}
                    onClick={() =>
                      change(
                        "/api/admin/codes",
                        { action: "set_active", code: c.code, active: !c.active },
                        format(t.admin.confirmCode, { code: c.code })
                      )
                    }
                  >
                    {c.active ? t.admin.turnOff : t.admin.turnOn}
                  </button>
                </div>
              ))}
            </section>

            <section className={`${card} space-y-2`}>
              <h2 className="font-extrabold">{t.admin.history}</h2>
              {audit.length === 0 && <p className="text-sm">{t.admin.noHistory}</p>}
              {audit.map((row) => (
                <p key={row.id} className="text-xs text-slate-700 break-all">
                  {date(row.at)} · {row.admin} · {row.action} · {row.target} · {row.detail}
                </p>
              ))}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
