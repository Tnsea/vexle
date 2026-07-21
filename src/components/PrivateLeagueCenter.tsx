"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { SocialSafetyActions } from "@/components/SocialSafetyActions";
import type {
  ApiErrorResponse,
  CreatePrivateLeagueResponse,
  PrivateLeagueCenterResponse,
  PrivateLeagueDetailResponse,
  PrivateLeagueJoinPolicy,
  PrivateLeagueMemberView,
  PrivateLeagueMutationResponse,
  PrivateLeaguePublicProfileResponse,
  PrivateLeagueRankingEntry,
  PrivateLeagueRankingPeriod,
} from "@/types/api";

type Notice = { tone: "success" | "error" | "info"; message: string } | null;

function errorMessage(body: unknown, fallback: string) {
  return (body as ApiErrorResponse | null)?.error?.message || fallback;
}

async function jsonRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: init?.body
      ? { "Content-Type": "application/json", ...init.headers }
      : init?.headers,
  });
  const body = (await response.json().catch(() => null)) as T | ApiErrorResponse | null;
  if (!response.ok) throw new Error(errorMessage(body, "The request could not be completed."));
  return body as T;
}

function statusBadge(status: string) {
  if (status === "active") return "badge-success badge-outline";
  if (status === "pending") return "badge-warning badge-outline";
  if (status === "closed" || status === "removed" || status === "rejected") {
    return "badge-error badge-outline";
  }
  return "badge-outline";
}

function scoreLabel(entry: PrivateLeagueRankingEntry, period: PrivateLeagueRankingPeriod) {
  if (entry.completedDays === 0) return "Not drawn yet";
  if (period === "today") return `${entry.points}%`;
  return `${entry.points} pts · ${entry.averageScore}% avg`;
}

export function PrivateLeagueCenter({
  initialState,
  initialDetail,
}: {
  initialState?: PrivateLeagueCenterResponse;
  initialDetail?: PrivateLeagueDetailResponse;
}) {
  const closeDialogRef = useRef<HTMLDialogElement>(null);
  const leaveDialogRef = useRef<HTMLDialogElement>(null);
  const removeDialogRef = useRef<HTMLDialogElement>(null);
  const profileDialogRef = useRef<HTMLDialogElement>(null);
  const [center, setCenter] = useState<PrivateLeagueCenterResponse | null>(initialState ?? null);
  const [detail, setDetail] = useState<PrivateLeagueDetailResponse | null>(initialDetail ?? null);
  const [selectedLeagueId, setSelectedLeagueId] = useState<string | null>(initialDetail?.league.id ?? initialState?.leagues[0]?.id ?? null);
  const [period, setPeriod] = useState<PrivateLeagueRankingPeriod>(initialDetail?.period ?? "today");
  const [name, setName] = useState("");
  const [joinPolicy, setJoinPolicy] = useState<PrivateLeagueJoinPolicy>("approval");
  const [removeMember, setRemoveMember] = useState<PrivateLeagueMemberView | null>(null);
  const [profile, setProfile] = useState<PrivateLeaguePublicProfileResponse | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [loading, setLoading] = useState(!initialState);
  const [busy, setBusy] = useState<string | null>(null);

  async function loadCenter(preferredLeagueId?: string | null) {
    const body = await jsonRequest<PrivateLeagueCenterResponse>("/api/v1/leagues");
    setCenter(body);
    const nextId = preferredLeagueId ?? selectedLeagueId ?? body.leagues[0]?.id ?? null;
    if (nextId && body.leagues.some((league) => league.id === nextId)) {
      setSelectedLeagueId(nextId);
      return nextId;
    }
    setSelectedLeagueId(null);
    setDetail(null);
    return null;
  }

  async function loadDetail(leagueId: string, nextPeriod = period) {
    const body = await jsonRequest<PrivateLeagueDetailResponse>(
      `/api/v1/leagues/${encodeURIComponent(leagueId)}?period=${nextPeriod}`,
    );
    setDetail(body);
    return body;
  }

  useEffect(() => {
    if (initialState) return;
    let current = true;
    void jsonRequest<PrivateLeagueCenterResponse>("/api/v1/leagues")
      .then(async (body) => {
        if (!current) return;
        setCenter(body);
        const firstId = body.leagues[0]?.id ?? null;
        setSelectedLeagueId(firstId);
        if (firstId) {
          const league = await jsonRequest<PrivateLeagueDetailResponse>(
            `/api/v1/leagues/${encodeURIComponent(firstId)}?period=today`,
          );
          if (current) setDetail(league);
        }
      })
      .catch((error) => {
        if (current) {
          setNotice({
            tone: "error",
            message: error instanceof Error ? error.message : "Private Leagues could not be loaded.",
          });
        }
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => { current = false; };
  }, [initialState]);

  async function refresh(leagueId = selectedLeagueId, nextPeriod = period) {
    const activeId = await loadCenter(leagueId);
    if (activeId) await loadDetail(activeId, nextPeriod);
  }

  useEffect(() => {
    const handleSafetyChange = () => {
      setLoading(true);
      setNotice(null);
      void refresh(selectedLeagueId, period)
        .catch((error) => {
          setNotice({
            tone: "error",
            message: error instanceof Error ? error.message : "Private Leagues could not be refreshed.",
          });
        })
        .finally(() => setLoading(false));
    };
    window.addEventListener("vexle:social-safety-changed", handleSafetyChange);
    return () => window.removeEventListener("vexle:social-safety-changed", handleSafetyChange);
  }, [period, selectedLeagueId]);

  async function createLeague(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("create");
    setNotice(null);
    try {
      const body = await jsonRequest<CreatePrivateLeagueResponse>("/api/v1/leagues", {
        method: "POST",
        body: JSON.stringify({ name, joinPolicy, requestId: crypto.randomUUID() }),
      });
      setName("");
      setSelectedLeagueId(body.league.id);
      await refresh(body.league.id, "today");
      setNotice({
        tone: "success",
        message: `${body.league.name} was created. Its private invite is ready to share.`,
      });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "League creation failed." });
    } finally {
      setBusy(null);
    }
  }

  async function mutate(
    path: string,
    method: "POST" | "PATCH",
    payload: Record<string, unknown>,
    actionKey: string,
    success: string,
  ) {
    if (!selectedLeagueId) return;
    setBusy(actionKey);
    setNotice(null);
    try {
      await jsonRequest<PrivateLeagueMutationResponse>(path, {
        method,
        body: JSON.stringify({ ...payload, requestId: crypto.randomUUID() }),
      });
      await refresh(selectedLeagueId);
      setNotice({ tone: "success", message: success });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "The League action failed." });
    } finally {
      setBusy(null);
    }
  }

  async function rotateInvite() {
    if (!selectedLeagueId) return;
    setBusy("rotate");
    setNotice(null);
    try {
      await jsonRequest<PrivateLeagueMutationResponse>(
        `/api/v1/leagues/${encodeURIComponent(selectedLeagueId)}/code/rotate`,
        { method: "POST", body: JSON.stringify({ requestId: crypto.randomUUID() }) },
      );
      await refresh(selectedLeagueId);
      setNotice({ tone: "success", message: "Invite code rotated. The previous link is now invalid." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Invite rotation failed." });
    } finally {
      setBusy(null);
    }
  }

  async function selectPeriod(nextPeriod: PrivateLeagueRankingPeriod) {
    if (!selectedLeagueId || nextPeriod === period) return;
    setPeriod(nextPeriod);
    setBusy("period");
    try {
      await loadDetail(selectedLeagueId, nextPeriod);
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Ranking could not be loaded." });
    } finally {
      setBusy(null);
    }
  }

  async function copyText(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice({ tone: "success", message: `${label} copied.` });
    } catch {
      setNotice({ tone: "info", message: `Copy was blocked. Select the ${label.toLowerCase()} manually.` });
    }
  }

  async function shareInvite() {
    if (!detail?.invite) return;
    if (!navigator.share) {
      await copyText(detail.invite.url, "Invite link");
      return;
    }
    try {
      await navigator.share({
        title: `Join ${detail.league.name} on Vexle`,
        text: `Join my private Vexle League, ${detail.league.name}.`,
        url: detail.invite.url,
      });
    } catch (error) {
      if ((error as DOMException).name !== "AbortError") {
        setNotice({ tone: "info", message: "Sharing was unavailable. Copy the invite link instead." });
      }
    }
  }

  async function openProfile(member: PrivateLeagueMemberView) {
    if (!selectedLeagueId || !member.profileAvailable) return;
    setProfile(null);
    setBusy(`profile:${member.id}`);
    profileDialogRef.current?.showModal();
    try {
      setProfile(await jsonRequest<PrivateLeaguePublicProfileResponse>(
        `/api/v1/leagues/${encodeURIComponent(selectedLeagueId)}/members/${encodeURIComponent(member.id)}/public`,
      ));
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Member profile could not be loaded." });
      profileDialogRef.current?.close();
    } finally {
      setBusy(null);
    }
  }

  const membersById = useMemo(
    () => new Map(detail?.members.map((member) => [member.id, member]) ?? []),
    [detail],
  );
  const owner = detail?.league.viewer.role === "owner";
  const active = detail?.league.status === "active";
  const pendingMembers = detail?.members.filter((member) => member.status === "pending") ?? [];
  const removableMembers = detail?.members.filter(
    (member) => member.status === "active" && member.role !== "owner",
  ) ?? [];

  function RankingName({ entry }: { entry: PrivateLeagueRankingEntry }) {
    const member = membersById.get(entry.memberId);
    const name = member?.profileUrl ? (
      <Link className="ranking-profile-link" href={member.profileUrl}>{entry.displayName}</Link>
    ) : <strong>{entry.displayName}</strong>;
    return member?.profileAvailable ? (
      <span className="inline-flex flex-wrap items-center gap-2">
        {name}
        <button className="btn btn-ghost btn-xs min-h-11" type="button" onClick={() => void openProfile(member)}>
          League card
        </button>
      </span>
    ) : name;
  }

  function SafetyActionsForMember({ member }: { member: PrivateLeagueMemberView | undefined }) {
    if (!member?.safetySubjectKey || member.isViewer || member.blocked) return null;
    return (
      <SocialSafetyActions
        subjectKey={member.safetySubjectKey}
        displayName={member.displayName}
        source="league"
      />
    );
  }

  return (
    <section className="card bg-base-100 account-card" id="leagues" aria-labelledby="private-leagues-title" aria-busy={loading || Boolean(busy)}>
      <div className="card-body gap-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <span className="badge badge-outline">Private social play</span>
            <h2 className="card-title mt-2" id="private-leagues-title">Private Leagues</h2>
            <p className="max-w-3xl">
              Compare valid Daily Draw results with up to 25 people. Invites and League activity
              never change Growth odds or award access.
            </p>
          </div>
          <span className="badge badge-ghost">Today + 7 Days</span>
        </header>

        {notice && (
          <div className={`alert ${notice.tone === "error" ? "alert-error" : notice.tone === "success" ? "alert-success" : "alert-info"}`} role={notice.tone === "error" ? "alert" : "status"}>
            <span>{notice.message}</span>
          </div>
        )}

        {loading && <div className="skeleton h-32 w-full" aria-label="Loading Private Leagues" />}

        {center && !center.prerequisites.accountConnected && (
          <div className="alert alert-info">
            <span>Sign in to your Vexle account before creating or joining a Private League.</span>
          </div>
        )}

        {center?.prerequisites.accountConnected && !center.prerequisites.publicDisplayName && (
          <div className="alert alert-warning sm:alert-horizontal">
            <span>Set a moderated public Ranking name before creating or joining. Existing League history remains private and unchanged.</span>
            <Link className="btn btn-sm" href="/#daily-ranking">Set public name</Link>
          </div>
        )}

        {center?.prerequisites.publicDisplayName && (
          <form className="grid gap-3 rounded-box border border-base-300 bg-base-200 p-4 md:grid-cols-[minmax(0,1fr)_minmax(12rem,0.45fr)_auto] md:items-end" onSubmit={(event) => void createLeague(event)}>
            <label className="form-control">
              <span className="label-text">League name</span>
              <input className="input w-full" value={name} onChange={(event) => setName(event.target.value)} minLength={3} maxLength={40} placeholder="Weekend flag club" required />
            </label>
            <label className="form-control">
              <span className="label-text">Who can join</span>
              <select className="select min-h-11 w-full" value={joinPolicy} onChange={(event) => setJoinPolicy(event.target.value as PrivateLeagueJoinPolicy)}>
                <option value="approval">Owner approval</option>
                <option value="open">Anyone with current link</option>
              </select>
            </label>
            <button className="btn" type="submit" disabled={Boolean(busy) || name.trim().length < 3}>
              {busy === "create" ? "Creating…" : "Create League"}
            </button>
          </form>
        )}

        {center && center.leagues.length === 0 && center.prerequisites.publicDisplayName && (
          <div className="alert alert-info">
            <span>No Leagues yet. Create one here, or open a private invite from a friend.</span>
          </div>
        )}

        {center && center.leagues.length > 0 && (
          <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(14rem,0.32fr)_minmax(0,1fr)]">
            <aside aria-label="Your Private Leagues">
              <ul className="list rounded-box border border-base-300 bg-base-100">
                {center.leagues.map((league) => (
                  <li className="list-row" key={league.id}>
                    <button
                      className={`btn btn-ghost h-auto min-h-14 w-full justify-start whitespace-normal text-left ${selectedLeagueId === league.id ? "btn-active" : ""}`}
                      type="button"
                      onClick={() => {
                        setSelectedLeagueId(league.id);
                        setPeriod("today");
                        setBusy("select");
                        void loadDetail(league.id, "today").catch((error) => {
                          setNotice({ tone: "error", message: error instanceof Error ? error.message : "League could not be loaded." });
                        }).finally(() => setBusy(null));
                      }}
                    >
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate">{league.name}</strong>
                        <span className="block text-sm font-normal opacity-70">{league.memberCount}/25 members · {league.viewer.role}</span>
                      </span>
                      <span className={`badge badge-sm ${statusBadge(league.status)}`}>{league.status}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </aside>

            {detail ? (
              <div className="min-w-0 space-y-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xl font-bold">{detail.league.name}</h3>
                      <span className={`badge ${statusBadge(detail.league.status)}`}>{detail.league.status}</span>
                      <span className="badge badge-outline">{detail.league.joinPolicy === "approval" ? "Approval" : "Open link"}</span>
                    </div>
                    <p className="mt-1 text-sm opacity-70">Private ranking window {detail.window.startsOn} to {detail.window.endsOn} UTC.</p>
                  </div>
                  {active && (
                    owner ? (
                      <button className="btn btn-sm btn-error btn-outline" type="button" disabled={Boolean(busy)} onClick={() => closeDialogRef.current?.showModal()}>Close League</button>
                    ) : detail.league.viewer.status === "active" ? (
                      <button className="btn btn-sm btn-outline" type="button" disabled={Boolean(busy)} onClick={() => leaveDialogRef.current?.showModal()}>Leave League</button>
                    ) : null
                  )}
                </div>

                <div className="stats stats-vertical w-full border border-base-300 sm:stats-horizontal">
                  <div className="stat"><div className="stat-title">Members</div><div className="stat-value">{detail.stats.members}</div><div className="stat-desc">of 25 active</div></div>
                  <div className="stat"><div className="stat-title">Drawn today</div><div className="stat-value">{detail.stats.completedToday}</div><div className="stat-desc">valid Daily results</div></div>
                  {owner && <div className="stat"><div className="stat-title">Waiting</div><div className="stat-value">{detail.stats.pending}</div><div className="stat-desc">approval requests</div></div>}
                </div>

                {detail.invite && (
                  <div className="rounded-box border border-base-300 bg-base-200 p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <span className="badge badge-outline">Owner invite</span>
                        <p className="mt-2 break-all font-mono text-sm">{detail.invite.code}</p>
                        <p className="mt-1 text-sm opacity-70">Rotating revokes the old code and link immediately.</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button className="btn btn-sm" type="button" onClick={() => void copyText(detail.invite!.code, "Invite code")}>Copy code</button>
                        <button className="btn btn-sm" type="button" onClick={() => void copyText(detail.invite!.url, "Invite link")}>Copy link</button>
                        <button className="btn btn-sm" type="button" onClick={() => void shareInvite()}>Share</button>
                        <button className="btn btn-sm btn-outline" type="button" disabled={Boolean(busy)} onClick={() => void rotateInvite()}>{busy === "rotate" ? "Rotating…" : "Rotate"}</button>
                      </div>
                    </div>
                    <label className="form-control mt-4 max-w-sm">
                      <span className="label-text">Join policy</span>
                      <select
                        className="select min-h-11 w-full"
                        value={detail.league.joinPolicy}
                        disabled={Boolean(busy)}
                        onChange={(event) => void mutate(
                          `/api/v1/leagues/${encodeURIComponent(detail.league.id)}`,
                          "PATCH",
                          { action: "set-policy", joinPolicy: event.target.value },
                          "policy",
                          "Join policy updated.",
                        )}
                      >
                        <option value="approval">Owner approval</option>
                        <option value="open">Anyone with current link</option>
                      </select>
                    </label>
                  </div>
                )}

                {owner && pendingMembers.length > 0 && (
                  <section aria-labelledby="league-pending-title">
                    <h4 className="font-bold" id="league-pending-title">Join requests</h4>
                    <ul className="list mt-2 rounded-box border border-base-300">
                      {pendingMembers.map((member) => (
                        <li className="list-row" key={member.id}>
                          <div className="list-col-grow"><strong>{member.displayName}</strong><span className="text-sm opacity-70">Requested {new Date(member.requestedAt).toLocaleString()}</span></div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button className="btn btn-sm" type="button" disabled={Boolean(busy)} onClick={() => void mutate(`/api/v1/leagues/${detail.league.id}/members/${member.id}`, "PATCH", { action: "approve" }, `approve:${member.id}`, `${member.displayName} joined the League.`)}>Approve</button>
                            <button className="btn btn-sm btn-ghost" type="button" disabled={Boolean(busy)} onClick={() => void mutate(`/api/v1/leagues/${detail.league.id}/members/${member.id}`, "PATCH", { action: "reject" }, `reject:${member.id}`, `${member.displayName}'s request was rejected.`)}>Reject</button>
                            <SafetyActionsForMember member={member} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <section aria-labelledby="league-ranking-title">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <h4 className="font-bold" id="league-ranking-title">Daily ranking</h4>
                    <div role="tablist" className="tabs tabs-box" aria-label="League ranking period">
                      {(["today", "7-days"] as const).map((value) => (
                        <button key={value} role="tab" className={`tab min-h-11 ${period === value ? "tab-active" : ""}`} aria-selected={period === value} type="button" disabled={busy === "period"} onClick={() => void selectPeriod(value)}>{value === "today" ? "Today" : "Last 7 Days"}</button>
                      ))}
                    </div>
                  </div>
                  <div role="tabpanel" aria-label={period === "today" ? "Today League ranking" : "Last 7 Days League ranking"} className="mt-3">
                    {detail.ranking.length === 0 ? (
                      <div className="alert alert-info"><span>No visible ranking rows are available for this membership state.</span></div>
                    ) : (
                      <>
                        <div className="hidden overflow-x-auto rounded-box border border-base-300 md:block">
                          <table className="table table-sm">
                            <thead><tr><th>Rank</th><th>Member</th><th>Score</th><th>Days</th><th>Today</th><th>Status</th></tr></thead>
                            <tbody>
                              {detail.ranking.map((entry) => (
                                <tr key={entry.memberId}>
                                  <td>{entry.rank ?? "—"}</td>
                                  <td><div className="space-y-2"><div><RankingName entry={entry} />{entry.isViewer && <span className="badge badge-sm badge-ghost ml-2">You</span>}</div><SafetyActionsForMember member={membersById.get(entry.memberId)} /></div></td>
                                  <td>{scoreLabel(entry, period)}</td>
                                  <td>{entry.completedDays}</td>
                                  <td>{entry.completedToday ? "Complete" : "Not drawn"}</td>
                                  <td>{entry.former ? <span className="badge badge-outline">Former</span> : <span className="badge badge-success badge-outline">Active</span>}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <ul className="list rounded-box border border-base-300 md:hidden">
                          {detail.ranking.map((entry) => (
                            <li className="list-row" key={entry.memberId}>
                              <span className="font-mono text-lg">{entry.rank ?? "—"}</span>
                              <div className="list-col-grow"><RankingName entry={entry} /><span className="text-sm opacity-70">{scoreLabel(entry, period)} · {entry.completedToday ? "Complete today" : "Not drawn today"}</span><div className="list-col-wrap mt-2"><SafetyActionsForMember member={membersById.get(entry.memberId)} /></div></div>
                              <span className={`badge badge-sm ${entry.former ? "badge-outline" : "badge-success badge-outline"}`}>{entry.former ? "Former" : "Active"}</span>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                </section>

                {owner && active && removableMembers.length > 0 && (
                  <section aria-labelledby="league-members-title">
                    <h4 className="font-bold" id="league-members-title">Member management</h4>
                    <ul className="list mt-2 rounded-box border border-base-300">
                      {removableMembers.map((member) => (
                        <li className="list-row" key={member.id}>
                          <div className="list-col-grow"><strong>{member.displayName}</strong><span className="text-sm opacity-70">Joined {member.joinedAt ? new Date(member.joinedAt).toLocaleDateString() : "—"}</span></div>
                          <div className="flex flex-wrap items-center gap-2"><SafetyActionsForMember member={member} /><button className="btn btn-sm btn-error btn-outline min-h-11" type="button" disabled={Boolean(busy)} onClick={() => { setRemoveMember(member); removeDialogRef.current?.showModal(); }}>Remove</button></div>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            ) : <div className="skeleton min-h-64 w-full" aria-label="Loading selected League" />}
          </div>
        )}
      </div>

      <dialog ref={closeDialogRef} className="modal" aria-labelledby="close-league-title">
        <div className="modal-box">
          <h3 className="text-lg font-bold" id="close-league-title">Close this Private League?</h3>
          <p className="py-4">The invite stops working immediately. Vexle freezes the current seven-day ranking snapshot and removes member profile access. This cannot be reopened in v1.</p>
          <div className="modal-action"><button className="btn btn-ghost" type="button" onClick={() => closeDialogRef.current?.close()}>Keep League</button><button className="btn btn-error" type="button" disabled={Boolean(busy)} onClick={() => void mutate(`/api/v1/leagues/${selectedLeagueId}`, "PATCH", { action: "close" }, "close", "League closed and final ranking snapshot saved.").then(() => closeDialogRef.current?.close())}>Close permanently</button></div>
        </div>
        <form method="dialog" className="modal-backdrop"><button type="submit" aria-label="Close League confirmation">close</button></form>
      </dialog>

      <dialog ref={leaveDialogRef} className="modal" aria-labelledby="leave-league-title">
        <div className="modal-box">
          <h3 className="text-lg font-bold" id="leave-league-title">Leave this Private League?</h3>
          <p className="py-4">Your recent ranking snapshot remains temporarily visible, but members immediately lose access to your public League profile.</p>
          <div className="modal-action"><button className="btn btn-ghost" type="button" onClick={() => leaveDialogRef.current?.close()}>Stay</button><button className="btn btn-error" type="button" disabled={Boolean(busy)} onClick={() => void mutate(`/api/v1/leagues/${selectedLeagueId}/leave`, "POST", {}, "leave", "You left the League. Your bounded ranking snapshot was saved.").then(() => leaveDialogRef.current?.close())}>Leave League</button></div>
        </div>
        <form method="dialog" className="modal-backdrop"><button type="submit" aria-label="Close leave confirmation">close</button></form>
      </dialog>

      <dialog ref={removeDialogRef} className="modal" aria-labelledby="remove-league-member-title" onClose={() => setRemoveMember(null)}>
        <div className="modal-box">
          <h3 className="text-lg font-bold" id="remove-league-member-title">Remove {removeMember?.displayName || "this member"}?</h3>
          <p className="py-4">Their recent ranking snapshot remains temporarily visible, but their profile becomes unavailable immediately. They can request again only with the current invite.</p>
          <div className="modal-action"><button className="btn btn-ghost" type="button" onClick={() => removeDialogRef.current?.close()}>Keep member</button><button className="btn btn-error" type="button" disabled={!removeMember || Boolean(busy)} onClick={() => removeMember && void mutate(`/api/v1/leagues/${selectedLeagueId}/members/${removeMember.id}`, "PATCH", { action: "remove" }, `remove:${removeMember.id}`, `${removeMember.displayName} was removed.`).then(() => removeDialogRef.current?.close())}>Remove member</button></div>
        </div>
        <form method="dialog" className="modal-backdrop"><button type="submit" aria-label="Close member removal">close</button></form>
      </dialog>

      <dialog ref={profileDialogRef} className="modal" aria-labelledby="league-member-profile-title" onClose={() => setProfile(null)}>
        <div className="modal-box max-w-3xl">
          {profile ? (
            <div className="space-y-5">
              <div><span className="badge badge-outline">League public profile</span><h3 className="mt-2 text-xl font-bold" id="league-member-profile-title">{profile.member.displayName}</h3><p className="text-sm opacity-70">Only the public projection below is shared with active League members.</p></div>
              <div className="stats stats-vertical w-full border border-base-300 sm:stats-horizontal"><div className="stat"><div className="stat-title">World Map</div><div className="stat-value">{profile.worldMap.unlocked}</div><div className="stat-desc">of {profile.worldMap.total} lit · {profile.worldMap.progressPercent}%</div></div><div className="stat"><div className="stat-title">Daily best</div><div className="stat-value">{profile.stats.best}%</div><div className="stat-desc">{profile.stats.playedDaily} Daily plays</div></div><div className="stat"><div className="stat-title">Stickers</div><div className="stat-value">{profile.stickers.length}</div><div className="stat-desc">{profile.trophies.length} Trophies</div></div></div>
              <div><h4 className="font-bold">Sticker Collection</h4>{profile.stickers.length ? <ul className="mt-2 flex flex-wrap gap-2">{profile.stickers.map((sticker) => <li className="badge badge-outline" key={sticker.id}>{sticker.country} · {sticker.packTitle}{sticker.equipped ? " · Equipped" : ""}</li>)}</ul> : <p className="mt-1 text-sm opacity-70">No earned Stickers yet.</p>}</div>
              <div><h4 className="font-bold">Trophies</h4>{profile.trophies.length ? <ul className="mt-2 flex flex-wrap gap-2">{profile.trophies.map((trophy) => <li className="badge" key={trophy.packKey}>{trophy.packTitle}</li>)}</ul> : <p className="mt-1 text-sm opacity-70">No Pack Trophies yet.</p>}</div>
              <div className="modal-action"><button className="btn" type="button" onClick={() => profileDialogRef.current?.close()}>Done</button></div>
            </div>
          ) : <div><h3 className="text-lg font-bold" id="league-member-profile-title">Loading public profile…</h3><div className="skeleton mt-4 h-40 w-full" /></div>}
        </div>
        <form method="dialog" className="modal-backdrop"><button type="submit" aria-label="Close member profile">close</button></form>
      </dialog>
    </section>
  );
}
