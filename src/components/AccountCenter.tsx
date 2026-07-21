"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { DrawRankingProfileSettings } from "@/components/DrawRankingProfileSettings";
import { FriendInviteCenter } from "@/components/FriendInviteCenter";
import { MyVexleOverview } from "@/components/MyVexleOverview";
import { PrivateActivityInbox } from "@/components/PrivateActivityInbox";
import { PrivateLeagueCenter } from "@/components/PrivateLeagueCenter";
import { PublicProfileCenter } from "@/components/PublicProfileCenter";
import { SocialSafetyCenter } from "@/components/SocialSafetyCenter";
import { ADVANCED_SURFACES_ENABLED } from "@/lib/release-scope";
import type {
  AccountStateResponse,
  ApiErrorResponse,
  DeleteAccountResponse,
  PasswordAccountResponse,
  RecoveryDeviceView,
  RevokeAccountDeviceResponse,
} from "@/types/api";

type Notice = { tone: "success" | "error" | "info"; message: string } | null;

const accountBenefits = [
  {
    icon: "streak",
    title: "Keep your streaks",
    description: "Your progress and stats stay with you on every device",
  },
  {
    icon: "ranking",
    title: "Daily ranking",
    description: "See how your drawing compares with every player",
  },
] as const;

function AccountBenefitIcon({ name }: { name: (typeof accountBenefits)[number]["icon"] }) {
  const common = {
    width: 24,
    height: 24,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  if (name === "streak") {
    return (
      <svg {...common}>
        <path d="M12.1 21c4.1 0 7.4-2.7 7.4-6.7 0-3.1-1.8-5.7-4.8-8.1.1 2.3-.7 3.7-2 4.6.1-3.4-1.7-5.9-4.5-7.8.1 3.2-1.1 5.1-2.2 6.8-1 1.5-1.6 2.9-1.6 4.7C4.4 18.4 7.8 21 12.1 21Z" />
        <path d="M9.2 17.1c0-1.8 1-3 2.8-4.4.1 1.4.7 2.2 1.6 2.9.7.6 1.1 1.2 1.1 2 0 1.9-1.3 3.1-2.8 3.1-1.6 0-2.7-1.4-2.7-3.6Z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M5 20v-5M12 20V9M19 20V4" />
      <path d="M3 20h18" />
    </svg>
  );
}

function AccountBrandBar() {
  return (
    <nav className="account-auth-nav" aria-label="Account">
      <Link className="account-auth-brand" href="/" aria-label="Vexle home">
        <Image src="/seo/favicon.svg" alt="" width={20} height={20} aria-hidden="true" />
        <span>
          <strong>Vexle</strong>
          <small>account</small>
        </span>
      </Link>
      <Link className="account-back-link" href="/">Back to game</Link>
    </nav>
  );
}

function AnonymousAccountCard({
  isLoading,
  onAuthenticated,
}: {
  isLoading: boolean;
  onAuthenticated: (state: PasswordAccountResponse, mode: "signin" | "register") => void;
}) {
  const [mode, setMode] = useState<"signin" | "register">("register");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function submitCredentials(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (mode === "register" && password !== confirmation) {
      setError("The two passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const body = await jsonRequest<PasswordAccountResponse>(
        `/api/v1/account/password/${mode === "register" ? "register" : "login"}`,
        {
          method: "POST",
          body: JSON.stringify({ identifier, password }),
        },
      );
      onAuthenticated(body, mode);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "The account request could not be completed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="hero account-auth-stage">
      <div className="hero-content">
        <section className="card card-border bg-base-100 account-signin-card" aria-labelledby="account-signin-title">
          <div className="card-body">
            <header className="account-signin-intro">
              <span className="badge badge-outline account-auth-badge">Free account</span>
              <h1 id="account-signin-title">Make your flags count</h1>
              <p>One free account keeps everything you play, on every device.</p>
            </header>

            <ul className="list account-benefit-list" aria-label="Account benefits">
              {accountBenefits.map((benefit) => (
                <li className="list-row" key={benefit.title}>
                  <span className="account-benefit-icon">
                    <AccountBenefitIcon name={benefit.icon} />
                  </span>
                  <span className="list-col-grow account-benefit-copy">
                    <strong>{benefit.title}</strong>
                    <span>{benefit.description}</span>
                  </span>
                </li>
              ))}
            </ul>

            <div className="tabs tabs-box account-credential-tabs" role="tablist" aria-label="Account access">
              <button
                className={`tab ${mode === "register" ? "tab-active" : ""}`}
                type="button"
                role="tab"
                aria-selected={mode === "register"}
                onClick={() => {
                  setMode("register");
                  setError("");
                }}
              >
                Create account
              </button>
              <button
                className={`tab ${mode === "signin" ? "tab-active" : ""}`}
                type="button"
                role="tab"
                aria-selected={mode === "signin"}
                onClick={() => {
                  setMode("signin");
                  setError("");
                }}
              >
                Sign in
              </button>
            </div>

            <form className="account-credential-form" onSubmit={(event) => void submitCredentials(event)}>
              <fieldset className="fieldset" disabled={isLoading || submitting}>
                <legend className="fieldset-legend">
                  {mode === "register" ? "Create your Vexle account" : "Welcome back"}
                </legend>
                <label className="fieldset-label" htmlFor="account-identifier">Username or email</label>
                <input
                  className="input input-bordered w-full"
                  id="account-identifier"
                  name="username"
                  type="text"
                  value={identifier}
                  onChange={(event) => setIdentifier(event.target.value)}
                  autoComplete="username"
                  minLength={3}
                  maxLength={254}
                  required
                />
                <label className="fieldset-label" htmlFor="account-password">Password</label>
                <input
                  className="input input-bordered w-full"
                  id="account-password"
                  name="password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                  minLength={mode === "register" ? 12 : 1}
                  maxLength={128}
                  required
                />
                {mode === "register" && (
                  <p className="fieldset-label">Use 12–128 characters. Long, unique passphrases work well.</p>
                )}
                {mode === "register" && (
                  <label className="fieldset-label" htmlFor="account-password-confirmation">Confirm password</label>
                )}
                {mode === "register" && (
                  <input
                    className="input input-bordered w-full"
                    id="account-password-confirmation"
                    name="password-confirmation"
                    type="password"
                    value={confirmation}
                    onChange={(event) => setConfirmation(event.target.value)}
                    autoComplete="new-password"
                    minLength={12}
                    maxLength={128}
                    required
                  />
                )}
                {error && <div className="alert alert-error" role="alert"><span>{error}</span></div>}
                <button className="btn btn-primary btn-block" type="submit">
                  {submitting
                    ? mode === "register" ? "Creating account…" : "Signing in…"
                    : mode === "register" ? "Create account" : "Sign in"}
                </button>
              </fieldset>
            </form>

            <div className="account-auth-actions">
              <Link className="btn btn-ghost account-guest-link" href="/">Continue as guest</Link>
            </div>

            {isLoading && <p className="account-auth-status" role="status">Checking this browser’s account…</p>}
            <p className="account-auth-legal">
              By continuing you agree to our <Link href="/terms/">Terms</Link> and <Link href="/privacy/">Privacy Policy</Link>.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

function PasswordSetupForm({
  onCreated,
}: {
  onCreated: (state: PasswordAccountResponse) => void;
}) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password !== confirmation) {
      setError("The two passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      onCreated(await jsonRequest<PasswordAccountResponse>("/api/v1/account/password/register", {
        method: "POST",
        body: JSON.stringify({ identifier, password }),
      }));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Password sign-in could not be added.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="account-credential-form account-credential-setup" onSubmit={(event) => void submit(event)}>
      <fieldset className="fieldset" disabled={submitting}>
        <legend className="fieldset-legend">Add password sign-in</legend>
        <label className="fieldset-label" htmlFor="setup-identifier">Username or email</label>
        <input className="input input-bordered w-full" id="setup-identifier" type="text" autoComplete="username" minLength={3} maxLength={254} required value={identifier} onChange={(event) => setIdentifier(event.target.value)} />
        <label className="fieldset-label" htmlFor="setup-password">Password</label>
        <input className="input input-bordered w-full" id="setup-password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} />
        <label className="fieldset-label" htmlFor="setup-password-confirmation">Confirm password</label>
        <input className="input input-bordered w-full" id="setup-password-confirmation" type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
        {error && <div className="alert alert-error" role="alert"><span>{error}</span></div>}
        <button className="btn btn-primary" type="submit">
          {submitting ? "Saving…" : "Save password sign-in"}
        </button>
      </fieldset>
    </form>
  );
}

function errorMessage(body: unknown, fallback: string) {
  return (body as ApiErrorResponse | null)?.error?.message || fallback;
}

async function jsonRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: init?.body ? { "Content-Type": "application/json", ...init.headers } : init?.headers,
  });
  const body = (await response.json().catch(() => null)) as T | ApiErrorResponse | null;
  if (!response.ok) throw new Error(errorMessage(body, "The request could not be completed."));
  return body as T;
}

export function AccountCenter({ initialState }: { initialState?: AccountStateResponse }) {
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const revokeDialogRef = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<AccountStateResponse | null>(initialState ?? null);
  const [deleteText, setDeleteText] = useState("");
  const [revokeDevice, setRevokeDevice] = useState<RecoveryDeviceView | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [isLoading, setIsLoading] = useState(!initialState);
  const [action, setAction] = useState<"export" | "revoke" | "delete" | "signout" | null>(null);

  useEffect(() => {
    if (initialState) return;
    let current = true;
    void jsonRequest<AccountStateResponse>("/api/v1/account/me")
      .then((body) => {
        if (current) setState(body);
      })
      .catch((error) => {
        if (current) {
          setNotice({
            tone: "error",
            message: error instanceof Error ? error.message : "Account data could not be loaded.",
          });
        }
      })
      .finally(() => {
        if (current) setIsLoading(false);
      });
    return () => {
      current = false;
    };
  }, [initialState]);

  async function signOutAccount() {
    setAction("signout");
    setNotice(null);
    try {
      await jsonRequest<{ signedOut: true; revoked: boolean }>("/api/v1/account/password/logout", {
        method: "POST",
      });
      window.location.assign("/account/");
    } catch (error) {
      setNotice({
        tone: "error",
        message: error instanceof Error ? error.message : "This browser could not be signed out.",
      });
      setAction(null);
    }
  }

  async function exportData() {
    setAction("export");
    setNotice(null);
    try {
      const body = await jsonRequest<Record<string, unknown>>("/api/v1/account/export", { method: "POST" });
      const url = URL.createObjectURL(new Blob([JSON.stringify(body, null, 2)], { type: "application/json" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `vexle-account-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setNotice({ tone: "success", message: "Your Vexle data export was downloaded." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Export failed." });
    } finally {
      setAction(null);
    }
  }

  async function revokeLinkedDevice() {
    if (!revokeDevice) return;
    setAction("revoke");
    setNotice(null);
    try {
      const body = await jsonRequest<RevokeAccountDeviceResponse>(
        `/api/v1/account/devices/${encodeURIComponent(revokeDevice.id)}`,
        { method: "DELETE" },
      );
      setState(body);
      revokeDialogRef.current?.close();
      setRevokeDevice(null);
      setNotice({
        tone: "success",
        message: body.revoked.current
          ? "This browser was signed out. Your saved Vexle account remains available."
          : "The linked browser was disconnected from your account.",
      });
      if (body.revoked.current) window.setTimeout(() => window.location.reload(), 1200);
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Browser revocation failed." });
    } finally {
      setAction(null);
    }
  }

  async function deleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (deleteText !== "DELETE") return;
    setAction("delete");
    setNotice(null);
    try {
      const body = await jsonRequest<DeleteAccountResponse>("/api/v1/account", { method: "DELETE" });
      deleteDialogRef.current?.close();
      setState(null);
      setNotice({
        tone: "success",
        message: `Account deleted with ${body.deletedResults} results across ${body.deletedDevices} linked ${body.deletedDevices === 1 ? "browser" : "browsers"}.`,
      });
      setDeleteText("");
      window.setTimeout(() => window.location.reload(), 1200);
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Deletion failed." });
      setAction(null);
    }
  }

  const busy = action !== null;

  return (
    <section className="account-center" aria-busy={isLoading || busy}>
      <AccountBrandBar />

      {notice && (
        <div
          className={`alert ${notice.tone === "error" ? "alert-error" : notice.tone === "success" ? "alert-success" : "alert-info"}`}
          role={notice.tone === "error" ? "alert" : "status"}
        >
          <span>{notice.message}</span>
        </div>
      )}

      {!state?.account && (
        <AnonymousAccountCard
          isLoading={isLoading}
          onAuthenticated={(body, mode) => {
            setState(body);
            setNotice({
              tone: "success",
              message: mode === "register"
                ? "Your Vexle account is ready. This browser’s progress is saved."
                : body.passwordAccount.merged
                  ? "Signed in. This browser’s local progress was combined with your account."
                  : "Signed in to your Vexle account.",
            });
          }}
        />
      )}

      {state?.account && (
        <>
          <header className="account-hero">
            <div>
              <p className="account-kicker">Vexle account</p>
              <h1>Your Vexle account.</h1>
              <p>
                Manage your sign-in, Daily ranking privacy, connected browsers, and data from one place.
              </p>
            </div>
          </header>

          <section className="card card-border bg-base-100 account-card account-oauth-card" aria-labelledby="account-identity-title">
            <div className="card-body">
              <div className="account-oauth-heading">
                <div>
                  <span className={`badge ${state.account.credential ? "badge-success badge-outline" : "badge-warning badge-outline"}`}>
                    {state.account.credential ? "Password sign-in active" : "Password sign-in needed"}
                  </span>
                  <h2 className="card-title" id="account-identity-title">Your account</h2>
                </div>
              </div>
              {state.account.credential ? (
                <>
                  <dl className="account-details account-credential-details">
                    <div><dt>Username or email</dt><dd>{state.account.credential.identifier}</dd></div>
                  </dl>
                  <div className="card-actions account-oauth-actions">
                    <button className="btn btn-outline" type="button" disabled={busy} onClick={() => void signOutAccount()}>
                      {action === "signout" ? "Signing out…" : "Sign out"}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p>Add a username or email and password before signing out so you can return to this saved account.</p>
                  <PasswordSetupForm onCreated={(body) => {
                    setState(body);
                    setNotice({ tone: "success", message: "Password sign-in was added to your Vexle account." });
                  }} />
                </>
              )}
            </div>
          </section>

          <DrawRankingProfileSettings
            initialDisplayName={state.account.publicDisplayName}
            initialVisible={state.account.rankingVisible}
          />

          {ADVANCED_SURFACES_ENABLED && (
            <>
              <MyVexleOverview />
              <PrivateActivityInbox />
              <FriendInviteCenter />
              <PrivateLeagueCenter />
              <PublicProfileCenter />
              <SocialSafetyCenter />
            </>
          )}

          <div className="account-action-grid">
            <article className="card card-border bg-base-100 account-card">
              <div className="card-body">
                <span className="badge badge-outline">Your data</span>
                <h2 className="card-title">Export your Vexle data</h2>
                <p>Download a private JSON copy of your saved play data.</p>
                <div className="card-actions">
                  <button className="btn" type="button" disabled={busy} onClick={() => void exportData()}>
                    {action === "export" ? "Preparing…" : "Export my data"}
                  </button>
                </div>
              </div>
            </article>

            <article className="card card-border bg-base-100 account-card">
              <div className="card-body">
                <span className="badge badge-outline">Account control</span>
                <h2 className="card-title">Delete your account</h2>
                <p>Deletion permanently removes the saved account and play data from every linked browser.</p>
                <div className="card-actions">
                  <button
                    className="btn btn-error btn-outline"
                    type="button"
                    disabled={busy}
                    onClick={() => deleteDialogRef.current?.showModal()}
                  >
                    Delete account
                  </button>
                </div>
              </div>
            </article>
          </div>

          <section className="card card-border bg-base-100 account-card account-device-card" aria-labelledby="linked-browsers-title">
            <div className="card-body">
              <div className="account-device-heading">
                <div>
                  <span className="badge badge-outline">Account security</span>
                  <h2 className="card-title" id="linked-browsers-title">Linked browsers</h2>
                </div>
                <span>{state.account.linkedDevices} connected</span>
              </div>
              <p>
                Vexle stores no browser fingerprint or device name. Disconnect a browser you no longer control.
              </p>
              <ul className="list account-device-list">
                {state.account.devices.map((device, index) => (
                  <li className="list-row" key={device.id}>
                    <div className="account-device-icon" aria-hidden="true">{index + 1}</div>
                    <div className="list-col-grow">
                      <strong>{device.current ? "This browser" : device.primary ? "Primary data browser" : `Linked browser ${index + 1}`}</strong>
                      <span>Last active <time dateTime={device.lastSeenAt}>{new Date(device.lastSeenAt).toLocaleString()}</time></span>
                      <span>Linked <time dateTime={device.linkedAt}>{new Date(device.linkedAt).toLocaleDateString()}</time></span>
                    </div>
                    <div className="account-device-status">
                      {device.current && <span className="badge badge-success badge-outline">Current</span>}
                      {device.primary && <span className="badge badge-outline">Primary</span>}
                    </div>
                    <button
                      className="btn btn-sm btn-error btn-outline"
                      type="button"
                      disabled={busy || !device.canRevoke}
                      onClick={() => {
                        setRevokeDevice(device);
                        revokeDialogRef.current?.showModal();
                      }}
                    >
                      {device.canRevoke ? "Disconnect" : "Required"}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </>
      )}

      <dialog ref={revokeDialogRef} className="modal" aria-labelledby="revoke-device-title" onClose={() => setRevokeDevice(null)}>
        <div className="modal-box">
          <h2 className="font-bold text-lg" id="revoke-device-title">Disconnect this browser?</h2>
          <p className="py-4">
            {revokeDevice?.current
              ? "This browser will return to a new local guest profile. Your saved Vexle account remains available."
              : "That browser will stop resolving to this account. Saved results, Stickers, earned access, and sharing remain unchanged."}
          </p>
          <div className="modal-action">
            <button
              className="btn btn-ghost"
              type="button"
              disabled={action === "revoke"}
              onClick={() => {
                setRevokeDevice(null);
                revokeDialogRef.current?.close();
              }}
            >
              Keep connected
            </button>
            <button className="btn btn-error" type="button" disabled={!revokeDevice || action === "revoke"} onClick={() => void revokeLinkedDevice()}>
              {action === "revoke" ? "Disconnecting…" : "Disconnect browser"}
            </button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop"><button type="submit" aria-label="Close browser revocation">close</button></form>
      </dialog>

      <dialog ref={deleteDialogRef} className="modal" aria-labelledby="delete-account-title">
        <div className="modal-box">
          <h2 className="font-bold text-lg" id="delete-account-title">Delete this Vexle account?</h2>
          <p className="py-4">
            This permanently removes the account, saved results, drawings, ranking identity,
            and links to every connected browser. It cannot be undone.
          </p>
          <form onSubmit={(event) => void deleteAccount(event)}>
            <label className="form-control">
              <span className="label-text">Type DELETE to confirm</span>
              <input className="input input-bordered w-full" value={deleteText} onChange={(event) => setDeleteText(event.target.value)} autoComplete="off" />
            </label>
            <div className="modal-action">
              <button className="btn btn-ghost" type="button" disabled={action === "delete"} onClick={() => deleteDialogRef.current?.close()}>
                Keep account
              </button>
              <button className="btn btn-error" type="submit" disabled={deleteText !== "DELETE" || action === "delete"}>
                {action === "delete" ? "Deleting…" : "Delete permanently"}
              </button>
            </div>
          </form>
        </div>
        <form method="dialog" className="modal-backdrop"><button type="submit" aria-label="Close delete confirmation">close</button></form>
      </dialog>
    </section>
  );
}
