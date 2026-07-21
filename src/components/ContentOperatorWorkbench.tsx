"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type OperatorRole = "editor" | "reviewer" | "publisher";
type WorkflowState = "draft" | "review" | "approved" | "rejected";
type WorkflowAction = "submit" | "approve" | "reject";
type AssetAction = WorkflowAction;

interface DomainSummary {
  key: string;
  label: string;
  version: string;
  itemCount: number;
  detail: string;
}

interface WorkflowEvent {
  sequence: number;
  requestId: string;
  action: string;
  actor: string;
  at: string;
  fromState: string | null;
  toState: string;
  note: string | null;
}

interface WorkflowProjection {
  id: string;
  state: WorkflowState;
  revision: number;
  preparedBy: string;
  approvedBy: string | null;
  createdAt: string;
  reviewedAt: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  importedAt: string;
  updatedAt: string;
  sourceRevision: string;
  artifactDigest: string;
  snapshotDigest: string;
  domainSummaries: DomainSummary[];
  events: WorkflowEvent[];
}

interface WorkbenchBase {
  schemaVersion: "content-operator-workbench-v1";
  rulesVersion: "content-operator-v1";
  providers: { google: boolean; apple: boolean };
  baseRelease: { id: string; digest: string };
}

type WorkbenchResponse = WorkbenchBase & (
  | { authenticated: false }
  | {
    authenticated: true;
    operator: { actor: string; roles: OperatorRole[] };
    sessionExpiresAt: string;
    workflows: WorkflowProjection[];
  }
);

interface MutationResponse {
  schemaVersion: "content-operator-workbench-v1";
  workflow: WorkflowProjection;
}

interface AssetEvent {
  sequence: number;
  requestId: string;
  action: string;
  actor: string;
  at: string;
  fromState: WorkflowState | null;
  toState: WorkflowState;
  note: string | null;
  visualChecked: boolean | null;
  licenseChecked: boolean | null;
}

interface AssetProjection {
  schemaVersion: "content-asset-intake-v1";
  id: string;
  state: WorkflowState;
  revision: number;
  uploader: string;
  approvedBy: string | null;
  createdAt: string;
  submittedAt: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  updatedAt: string;
  previewPath: string;
  evidence: {
    purpose: "flag-source-reference";
    flagCode: string;
    title: string;
    filename: string;
    mimeType: "image/png" | "image/svg+xml";
    byteSize: number;
    width: number;
    height: number;
    sourceDigest: string;
    previewDigest: string;
    previewByteSize: number;
    source: {
      url: string;
      publisher: string;
      retrievedAt: string;
      license: { name: string; spdxId: string | null; url: string | null; notice: string | null };
    };
  };
  events: AssetEvent[];
}

interface AssetWorkbenchResponse {
  schemaVersion: "content-asset-workbench-v1";
  rulesVersion: "content-asset-rules-v1";
  assets: AssetProjection[];
}

interface AssetMutationResponse {
  schemaVersion: "content-asset-workbench-v1";
  asset: AssetProjection;
}

type RegistrationRepositoryStatus = "pending" | "ready" | "registered" | "conflict";
type RegistrationSourceStatus = "approved" | "withdrawn" | "missing";

interface RegistrationEvent {
  sequence: number;
  requestId: string;
  action: string;
  actor: string;
  at: string;
  fromState: WorkflowState | null;
  toState: WorkflowState;
  note: string | null;
  geometryChecked: boolean | null;
  licenseChecked: boolean | null;
}

interface RegistrationProjection {
  id: string;
  state: WorkflowState;
  revision: number;
  preparedBy: string;
  approvedBy: string | null;
  createdAt: string;
  submittedAt: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  updatedAt: string;
  source: {
    assetId: string;
    revision: number;
    sourceDigest: string;
    previewDigest: string;
    approvedBy: string;
    approvedAt: string;
  };
  flagCode: string;
  assetId: string;
  assetRevision: number;
  pathCount: number;
  geometryDigest: string;
  artifactDigest: string | null;
  sourceStatus: RegistrationSourceStatus;
  repositoryStatus: RegistrationRepositoryStatus;
  sourcePreviewPath: string;
  previewPath: string;
  bundlePath: string | null;
  events: RegistrationEvent[];
}

interface RegistrationWorkbenchResponse {
  schemaVersion: "content-asset-registration-workbench-v1";
  rulesVersion: "content-asset-registration-rules-v1";
  registrations: RegistrationProjection[];
}

interface RegistrationMutationResponse {
  schemaVersion: "content-asset-registration-workbench-v1";
  registration: RegistrationProjection;
}

type ActivationEnvironment = "staging" | "production";
type ActivationState = "scheduled" | "claimed" | "succeeded" | "failed" | "cancelled";

interface ActivationPlanProjection {
  id: string;
  kind: "release" | "rollback";
  environment: ActivationEnvironment;
  state: ActivationState;
  revision: number;
  target: {
    releaseId: string;
    contentDigest: string;
    snapshotSchemaVersion: string;
    sourceRevision: string;
    buildId: string;
    keyId: string;
    builtAt: string;
    provenanceDigest: string;
  };
  provenance: {
    algorithm: "ed25519";
    payload: {
      schemaVersion: string;
      releaseId: string;
      contentDigest: string;
      snapshotSchemaVersion: string;
      environment: ActivationEnvironment;
      sourceRevision: string;
      buildId: string;
      keyId: string;
      builtAt: string;
    };
    digest: string;
  };
  activateAt: string;
  scheduledBy: string;
  note: string | null;
  rollbackOfPlanId: string | null;
  targetPlanId: string | null;
  claim: { claimedAt: string; leaseExpiresAt: string } | null;
  success: {
    providerDeploymentId: string;
    deployedRevision: string;
    deployedAt: string;
    cacheTags: string[];
    cacheInvalidatedAt: string;
    baseUrl: string;
    smokeCheckedAt: string;
    smokeStatus: "passed";
  } | null;
  failure: { code: string; summary: string; failedAt: string } | null;
  cancellation: { actor: string; reason: string; cancelledAt: string } | null;
  createdAt: string;
  updatedAt: string;
  events: Array<{
    sequence: number;
    action: string;
    actor: string;
    at: string;
    fromState: ActivationState | null;
    toState: ActivationState;
    note: string | null;
  }>;
}

interface ActivationWorkbenchResponse {
  schemaVersion: "content-activation-workbench-v1";
  rulesVersion: "content-activation-rules-v1";
  availability: {
    enabled: boolean;
    staging: boolean;
    production: boolean;
    rollback: boolean;
    worker: boolean;
  };
  currentRelease: { id: string; digest: string; snapshotSchemaVersion: string };
  authenticated: true;
  operator: { actor: string; roles: OperatorRole[] };
  activePlanId: string | null;
  plans: ActivationPlanProjection[];
}

interface ActivationMutationResponse {
  schemaVersion: "content-activation-workbench-v1";
  plan: ActivationPlanProjection;
}

interface AssetFormState {
  flagCode: string;
  title: string;
  sourceUrl: string;
  publisher: string;
  retrievedAt: string;
  licenseName: string;
  licenseSpdxId: string;
  licenseUrl: string;
  licenseNotice: string;
}

type Notice = { kind: "success" | "error" | "info"; message: string } | null;

const dateFormatter = new Intl.DateTimeFormat("en", {
  year: "numeric",
  month: "short",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
});

function formattedDate(value: string) {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? dateFormatter.format(timestamp) : "Invalid time";
}

function stateBadge(state: WorkflowState) {
  if (state === "review") return "badge-warning";
  if (state === "approved") return "badge-success";
  if (state === "rejected") return "badge-error";
  return "badge-neutral";
}

function activationStateBadge(state: ActivationState) {
  if (state === "scheduled" || state === "claimed") return "badge-warning";
  if (state === "succeeded") return "badge-success";
  if (state === "failed") return "badge-error";
  return "badge-neutral";
}

function repositoryStatusBadge(state: RegistrationRepositoryStatus) {
  if (state === "registered") return "badge-success";
  if (state === "ready") return "badge-info";
  if (state === "conflict") return "badge-error";
  return "badge-neutral";
}

async function decodedJson(response: Response) {
  const payload = await response.json().catch(() => null) as {
    error?: { message?: string };
  } | null;
  if (!response.ok) {
    throw new Error(payload?.error?.message || "The operation could not be completed.");
  }
  return payload;
}

function upsertWorkflow(workflows: WorkflowProjection[], workflow: WorkflowProjection) {
  return [workflow, ...workflows.filter((candidate) => candidate.id !== workflow.id)]
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}

function upsertAsset(assets: AssetProjection[], asset: AssetProjection) {
  return [asset, ...assets.filter((candidate) => candidate.id !== asset.id)]
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}

function upsertRegistration(
  registrations: RegistrationProjection[],
  registration: RegistrationProjection,
) {
  return [registration, ...registrations.filter((candidate) => candidate.id !== registration.id)]
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}

function upsertActivation(plans: ActivationPlanProjection[], plan: ActivationPlanProjection) {
  return [plan, ...plans.filter((candidate) => candidate.id !== plan.id)]
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}

function defaultActivationTime(minutes = 10) {
  const value = new Date(Date.now() + minutes * 60_000);
  const local = new Date(value.getTime() - value.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function canonicalLocalTime(value: string) {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null;
}

async function fileBase64(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 32_768) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 32_768));
  }
  return btoa(binary);
}

function initialAssetForm(): AssetFormState {
  return {
    flagCode: "",
    title: "",
    sourceUrl: "",
    publisher: "",
    retrievedAt: new Date().toISOString().slice(0, 10),
    licenseName: "",
    licenseSpdxId: "",
    licenseUrl: "",
    licenseNotice: "",
  };
}

export function ContentOperatorWorkbench() {
  const [workbench, setWorkbench] = useState<WorkbenchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [artifactText, setArtifactText] = useState("");
  const [sourceRevision, setSourceRevision] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [rejectNotes, setRejectNotes] = useState<Record<string, string>>({});
  const [assetWorkbench, setAssetWorkbench] = useState<AssetWorkbenchResponse | null>(null);
  const [assetLoading, setAssetLoading] = useState(false);
  const [assetLoadError, setAssetLoadError] = useState<string | null>(null);
  const [assetFile, setAssetFile] = useState<File | null>(null);
  const [assetForm, setAssetForm] = useState<AssetFormState>(initialAssetForm);
  const [assetRejectNotes, setAssetRejectNotes] = useState<Record<string, string>>({});
  const [assetChecks, setAssetChecks] = useState<Record<string, { visual: boolean; license: boolean }>>({});
  const [registrationWorkbench, setRegistrationWorkbench] = useState<RegistrationWorkbenchResponse | null>(null);
  const [registrationLoading, setRegistrationLoading] = useState(false);
  const [registrationLoadError, setRegistrationLoadError] = useState<string | null>(null);
  const [registrationFiles, setRegistrationFiles] = useState<Record<string, File | null>>({});
  const [registrationRejectNotes, setRegistrationRejectNotes] = useState<Record<string, string>>({});
  const [registrationChecks, setRegistrationChecks] = useState<Record<string, { geometry: boolean; license: boolean }>>({});
  const [activationWorkbench, setActivationWorkbench] = useState<ActivationWorkbenchResponse | null>(null);
  const [activationLoading, setActivationLoading] = useState(false);
  const [activationLoadError, setActivationLoadError] = useState<string | null>(null);
  const [activationEnvironment, setActivationEnvironment] = useState<ActivationEnvironment>("staging");
  const [activationAt, setActivationAt] = useState(defaultActivationTime);
  const [activationNote, setActivationNote] = useState("");
  const [provenanceText, setProvenanceText] = useState("");
  const [cancelReasons, setCancelReasons] = useState<Record<string, string>>({});
  const [rollbackTargetId, setRollbackTargetId] = useState("");
  const [rollbackAt, setRollbackAt] = useState(() => defaultActivationTime(5));
  const [rollbackReason, setRollbackReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await fetch("/api/v1/ops/content/workbench", {
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const payload = await decodedJson(response) as WorkbenchResponse;
      setWorkbench(payload);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "The workbench could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAssets = useCallback(async () => {
    setAssetLoading(true);
    setAssetLoadError(null);
    try {
      const response = await fetch("/api/v1/ops/content/assets", {
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      setAssetWorkbench(await decodedJson(response) as AssetWorkbenchResponse);
    } catch (error) {
      setAssetLoadError(error instanceof Error ? error.message : "The asset intake queue could not be loaded.");
    } finally {
      setAssetLoading(false);
    }
  }, []);

  const loadRegistrations = useCallback(async () => {
    setRegistrationLoading(true);
    setRegistrationLoadError(null);
    try {
      const response = await fetch("/api/v1/ops/content/registrations", {
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      setRegistrationWorkbench(await decodedJson(response) as RegistrationWorkbenchResponse);
    } catch (error) {
      setRegistrationLoadError(
        error instanceof Error ? error.message : "The asset registration queue could not be loaded.",
      );
    } finally {
      setRegistrationLoading(false);
    }
  }, []);

  const loadActivations = useCallback(async () => {
    setActivationLoading(true);
    setActivationLoadError(null);
    try {
      const response = await fetch("/api/v1/ops/content/activations", {
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      setActivationWorkbench(await decodedJson(response) as ActivationWorkbenchResponse);
    } catch (error) {
      setActivationLoadError(error instanceof Error ? error.message : "The activation queue could not be loaded.");
    } finally {
      setActivationLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const status = new URLSearchParams(window.location.search).get("auth");
    if (status === "ready") setNotice({ kind: "success", message: "Operator sign-in completed." });
    if (status === "denied") setNotice({ kind: "error", message: "Operator access was not granted." });
    if (status) window.history.replaceState(null, "", window.location.pathname);
  }, [load]);

  useEffect(() => {
    if (workbench?.authenticated) {
      void loadAssets();
      void loadRegistrations();
      void loadActivations();
    } else {
      setAssetWorkbench(null);
      setAssetLoadError(null);
      setRegistrationWorkbench(null);
      setRegistrationLoadError(null);
      setActivationWorkbench(null);
      setActivationLoadError(null);
    }
  }, [loadActivations, loadAssets, loadRegistrations, workbench?.authenticated]);

  const roles = useMemo(
    () => workbench?.authenticated ? new Set(workbench.operator.roles) : new Set<OperatorRole>(),
    [workbench],
  );

  const updateWorkflow = useCallback((workflow: WorkflowProjection) => {
    setWorkbench((current) => current?.authenticated
      ? { ...current, workflows: upsertWorkflow(current.workflows, workflow) }
      : current);
  }, []);

  const updateAsset = useCallback((asset: AssetProjection) => {
    setAssetWorkbench((current) => current
      ? { ...current, assets: upsertAsset(current.assets, asset) }
      : current);
  }, []);

  const updateRegistration = useCallback((registration: RegistrationProjection) => {
    setRegistrationWorkbench((current) => current
      ? { ...current, registrations: upsertRegistration(current.registrations, registration) }
      : current);
  }, []);

  const updateActivation = useCallback((plan: ActivationPlanProjection) => {
    setActivationWorkbench((current) => current
      ? { ...current, plans: upsertActivation(current.plans, plan) }
      : current);
  }, []);

  async function importDraft() {
    let artifact: unknown;
    try {
      artifact = JSON.parse(artifactText);
    } catch {
      setNotice({ kind: "error", message: "Paste a valid Draft artifact JSON object." });
      return;
    }
    setBusyKey("import");
    setNotice(null);
    try {
      const response = await fetch("/api/v1/ops/content/releases", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ requestId: crypto.randomUUID(), sourceRevision, artifact }),
      });
      const payload = await decodedJson(response) as MutationResponse;
      updateWorkflow(payload.workflow);
      setArtifactText("");
      setSourceRevision("");
      setNotice({ kind: "success", message: `${payload.workflow.id} was imported as a Draft.` });
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "The Draft could not be imported." });
    } finally {
      setBusyKey(null);
    }
  }

  async function transition(workflow: WorkflowProjection, action: WorkflowAction) {
    const note = action === "reject" ? rejectNotes[workflow.id] ?? "" : undefined;
    setBusyKey(`${workflow.id}:${action}`);
    setNotice(null);
    try {
      const response = await fetch(
        `/api/v1/ops/content/releases/${encodeURIComponent(workflow.id)}/transitions`,
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            action,
            requestId: crypto.randomUUID(),
            expectedRevision: workflow.revision,
            ...(note === undefined ? {} : { note }),
          }),
        },
      );
      const payload = await decodedJson(response) as MutationResponse;
      updateWorkflow(payload.workflow);
      if (action === "reject") {
        setRejectNotes((current) => ({ ...current, [workflow.id]: "" }));
      }
      setNotice({ kind: "success", message: `${workflow.id} is now ${payload.workflow.state}.` });
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "The review action could not be saved." });
    } finally {
      setBusyKey(null);
    }
  }

  async function uploadAsset() {
    if (!assetFile) {
      setNotice({ kind: "error", message: "Choose one PNG or SVG source file." });
      return;
    }
    const lowerName = assetFile.name.toLowerCase();
    const mimeType = lowerName.endsWith(".png")
      ? "image/png"
      : lowerName.endsWith(".svg")
        ? "image/svg+xml"
        : null;
    if (!mimeType || assetFile.size < 1 || assetFile.size > 1_048_576) {
      setNotice({ kind: "error", message: "Choose a PNG or SVG file no larger than 1 MiB." });
      return;
    }
    setBusyKey("asset-upload");
    setNotice(null);
    try {
      const dataBase64 = await fileBase64(assetFile);
      const response = await fetch("/api/v1/ops/content/assets", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          requestId: crypto.randomUUID(),
          purpose: "flag-source-reference",
          flagCode: assetForm.flagCode,
          title: assetForm.title,
          filename: assetFile.name,
          mimeType,
          dataBase64,
          sourceUrl: assetForm.sourceUrl,
          publisher: assetForm.publisher,
          retrievedAt: assetForm.retrievedAt,
          licenseName: assetForm.licenseName,
          licenseSpdxId: assetForm.licenseSpdxId || null,
          licenseUrl: assetForm.licenseUrl || null,
          licenseNotice: assetForm.licenseNotice || null,
        }),
      });
      const payload = await decodedJson(response) as AssetMutationResponse;
      updateAsset(payload.asset);
      setAssetFile(null);
      setAssetForm(initialAssetForm());
      const fileInput = document.getElementById("content-asset-file") as HTMLInputElement | null;
      if (fileInput) fileInput.value = "";
      setNotice({ kind: "success", message: `${payload.asset.evidence.title} was uploaded to private intake.` });
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "The asset could not be uploaded." });
    } finally {
      setBusyKey(null);
    }
  }

  async function transitionAsset(asset: AssetProjection, action: AssetAction) {
    const note = action === "reject" ? assetRejectNotes[asset.id] ?? "" : undefined;
    const checks = assetChecks[asset.id] ?? { visual: false, license: false };
    setBusyKey(`${asset.id}:asset:${action}`);
    setNotice(null);
    try {
      const response = await fetch(
        `/api/v1/ops/content/assets/${encodeURIComponent(asset.id)}/transitions`,
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            action,
            requestId: crypto.randomUUID(),
            expectedRevision: asset.revision,
            ...(action === "approve" ? { visualChecked: checks.visual, licenseChecked: checks.license } : {}),
            ...(note === undefined ? {} : { note }),
          }),
        },
      );
      const payload = await decodedJson(response) as AssetMutationResponse;
      updateAsset(payload.asset);
      if (action === "reject") {
        setAssetRejectNotes((current) => ({ ...current, [asset.id]: "" }));
      }
      if (action === "approve") {
        setAssetChecks((current) => ({ ...current, [asset.id]: { visual: false, license: false } }));
      }
      setNotice({ kind: "success", message: `${payload.asset.evidence.title} is now ${payload.asset.state}.` });
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "The asset review action could not be saved." });
    } finally {
      setBusyKey(null);
    }
  }

  async function prepareRegistration(asset: AssetProjection) {
    const file = registrationFiles[asset.id];
    if (!file) {
      setNotice({ kind: "error", message: "Choose one structured geometry JSON file." });
      return;
    }
    if (!file.name.toLowerCase().endsWith(".json") || file.size < 2 || file.size > 2_000_000) {
      setNotice({ kind: "error", message: "Choose a .json geometry candidate no larger than 2 MB." });
      return;
    }
    let geometry: unknown;
    try {
      geometry = JSON.parse(await file.text());
    } catch {
      setNotice({ kind: "error", message: "The geometry candidate must be valid JSON." });
      return;
    }
    setBusyKey(`${asset.id}:registration:prepare`);
    setNotice(null);
    try {
      const response = await fetch("/api/v1/ops/content/registrations", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          requestId: crypto.randomUUID(),
          sourceAssetId: asset.id,
          expectedSourceRevision: asset.revision,
          geometry,
        }),
      });
      const payload = await decodedJson(response) as RegistrationMutationResponse;
      updateRegistration(payload.registration);
      setRegistrationFiles((current) => ({ ...current, [asset.id]: null }));
      const input = document.getElementById(`content-registration-file-${asset.id}`) as HTMLInputElement | null;
      if (input) input.value = "";
      setNotice({
        kind: "success",
        message: `${payload.registration.assetId} was prepared for independent geometry review.`,
      });
    } catch (error) {
      setNotice({
        kind: "error",
        message: error instanceof Error ? error.message : "The registration candidate could not be prepared.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function transitionRegistration(
    registration: RegistrationProjection,
    action: AssetAction,
  ) {
    const note = action === "reject" ? registrationRejectNotes[registration.id] ?? "" : undefined;
    const checks = registrationChecks[registration.id] ?? { geometry: false, license: false };
    setBusyKey(`${registration.id}:registration:${action}`);
    setNotice(null);
    try {
      const response = await fetch(
        `/api/v1/ops/content/registrations/${encodeURIComponent(registration.id)}/transitions`,
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            action,
            requestId: crypto.randomUUID(),
            expectedRevision: registration.revision,
            ...(action === "approve"
              ? { geometryChecked: checks.geometry, licenseChecked: checks.license }
              : {}),
            ...(note === undefined ? {} : { note }),
          }),
        },
      );
      const payload = await decodedJson(response) as RegistrationMutationResponse;
      updateRegistration(payload.registration);
      if (action === "reject") {
        setRegistrationRejectNotes((current) => ({ ...current, [registration.id]: "" }));
      }
      if (action === "approve") {
        setRegistrationChecks((current) => ({
          ...current,
          [registration.id]: { geometry: false, license: false },
        }));
      }
      setNotice({
        kind: "success",
        message: `${payload.registration.assetId} is now ${payload.registration.state}.`,
      });
    } catch (error) {
      setNotice({
        kind: "error",
        message: error instanceof Error ? error.message : "The registration review action could not be saved.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function scheduleReleaseActivation() {
    let envelope: unknown;
    try {
      envelope = JSON.parse(provenanceText);
    } catch {
      setNotice({ kind: "error", message: "Paste a valid signed deployment provenance JSON envelope." });
      return;
    }
    const activateAtValue = canonicalLocalTime(activationAt);
    if (!activateAtValue) {
      setNotice({ kind: "error", message: "Choose a valid activation time." });
      return;
    }
    setBusyKey("activation-schedule");
    setNotice(null);
    try {
      const response = await fetch("/api/v1/ops/content/activations", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          kind: "release",
          environment: activationEnvironment,
          activateAt: activateAtValue,
          note: activationNote || null,
          envelope,
          requestId: crypto.randomUUID(),
        }),
      });
      const payload = await decodedJson(response) as ActivationMutationResponse;
      updateActivation(payload.plan);
      setProvenanceText("");
      setActivationNote("");
      setActivationAt(defaultActivationTime());
      setNotice({ kind: "success", message: `${payload.plan.environment} activation was scheduled with signed provenance.` });
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "The activation could not be scheduled." });
    } finally {
      setBusyKey(null);
    }
  }

  async function scheduleRollback() {
    const activateAtValue = canonicalLocalTime(rollbackAt);
    if (!activateAtValue) {
      setNotice({ kind: "error", message: "Choose a valid rollback time." });
      return;
    }
    setBusyKey("activation-rollback");
    setNotice(null);
    try {
      const response = await fetch("/api/v1/ops/content/activations", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          kind: "rollback",
          activateAt: activateAtValue,
          note: rollbackReason,
          targetPlanId: rollbackTargetId,
          requestId: crypto.randomUUID(),
        }),
      });
      const payload = await decodedJson(response) as ActivationMutationResponse;
      updateActivation(payload.plan);
      setRollbackTargetId("");
      setRollbackReason("");
      setRollbackAt(defaultActivationTime(5));
      setNotice({ kind: "success", message: `Rollback to ${payload.plan.target.releaseId} was scheduled.` });
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "The rollback could not be scheduled." });
    } finally {
      setBusyKey(null);
    }
  }

  async function cancelActivation(plan: ActivationPlanProjection) {
    const reason = cancelReasons[plan.id] ?? "";
    setBusyKey(`${plan.id}:activation:cancel`);
    setNotice(null);
    try {
      const response = await fetch(
        `/api/v1/ops/content/activations/${encodeURIComponent(plan.id)}/transitions`,
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            action: "cancel",
            requestId: crypto.randomUUID(),
            expectedRevision: plan.revision,
            reason,
          }),
        },
      );
      const payload = await decodedJson(response) as ActivationMutationResponse;
      updateActivation(payload.plan);
      setCancelReasons((current) => ({ ...current, [plan.id]: "" }));
      setNotice({ kind: "success", message: `${payload.plan.environment} activation was cancelled.` });
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "The activation could not be cancelled." });
    } finally {
      setBusyKey(null);
    }
  }

  async function signOut() {
    setBusyKey("signout");
    setNotice(null);
    try {
      const response = await fetch("/api/v1/ops/content/signout", {
        method: "POST",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });
      await decodedJson(response);
      setAssetWorkbench(null);
      setRegistrationWorkbench(null);
      setActivationWorkbench(null);
      await load();
      setNotice({ kind: "info", message: "The operator session was signed out." });
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "Sign-out failed." });
    } finally {
      setBusyKey(null);
    }
  }

  if (loading) {
    return (
      <div className="grid gap-4" aria-busy="true" aria-label="Loading content workbench">
        <div className="skeleton h-24 w-full" />
        <div className="skeleton h-52 w-full" />
      </div>
    );
  }

  if (loadError || !workbench) {
    return (
      <div className="alert alert-error" role="alert">
        <div className="min-w-0 flex-1">
          <strong>Workbench unavailable</strong>
          <p className="mt-1 text-sm">{loadError ?? "The workbench returned no state."}</p>
        </div>
        <button className="btn min-h-11" type="button" onClick={() => void load()}>Retry</button>
      </div>
    );
  }

  if (!workbench.authenticated) {
    const hasProvider = workbench.providers.google || workbench.providers.apple;
    return (
      <div className="grid gap-5">
        {notice ? (
          <div className={`alert ${notice.kind === "error" ? "alert-error" : notice.kind === "success" ? "alert-success" : "alert-info"}`} role="status">
            <span>{notice.message}</span>
          </div>
        ) : null}
        <section className="card card-border bg-base-100 shadow-none" aria-labelledby="operator-signin-title">
          <div className="card-body p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="card-title" id="operator-signin-title">Operator sign-in</h2>
              <span className="badge badge-outline">8-hour session</span>
            </div>
            <p className="max-w-2xl text-sm text-base-content/70">
              Access is limited to identities provisioned by an administrator. Player accounts and player sessions are not accepted here.
            </p>
            {hasProvider ? (
              <div className="card-actions mt-2 flex-wrap">
                {workbench.providers.google ? (
                  <a className="btn btn-primary min-h-11" href="/api/v1/ops/content/oauth/google">Continue with Google</a>
                ) : null}
                {workbench.providers.apple ? (
                  <a className="btn min-h-11" href="/api/v1/ops/content/oauth/apple">Continue with Apple</a>
                ) : null}
              </div>
            ) : (
              <div className="alert alert-warning" role="status">
                <span>No operator provider is configured on this environment.</span>
              </div>
            )}
          </div>
        </section>
        <div className="alert alert-soft" role="note">
          <span>This workbench can import, submit, approve, and reject Drafts. It cannot publish or deploy content.</span>
        </div>
      </div>
    );
  }

  const activeActivationPlan = activationWorkbench?.activePlanId
    ? activationWorkbench.plans.find((plan) => plan.id === activationWorkbench.activePlanId) ?? null
    : null;
  const rollbackCandidates = activationWorkbench?.plans.filter((plan) =>
    plan.environment === "production" &&
    plan.state === "succeeded" &&
    plan.id !== activationWorkbench.activePlanId &&
    plan.success &&
    (!activeActivationPlan?.success || Date.parse(plan.success.smokeCheckedAt) < Date.parse(activeActivationPlan.success.smokeCheckedAt))
  ) ?? [];
  const activationEnvironmentAvailable = activationEnvironment === "staging"
    ? activationWorkbench?.availability.staging === true
    : activationWorkbench?.availability.production === true;

  return (
    <div className="grid gap-6">
      <section className="card card-border bg-base-100 shadow-none" aria-labelledby="operator-session-title">
        <div className="card-body p-5 sm:p-7">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <h2 className="card-title" id="operator-session-title">Signed in as {workbench.operator.actor}</h2>
              <div className="mt-2 flex flex-wrap gap-2" aria-label="Operator roles">
                {workbench.operator.roles.map((role) => <span className="badge badge-outline capitalize" key={role}>{role}</span>)}
              </div>
              <p className="mt-3 text-xs text-base-content/60">Session expires {formattedDate(workbench.sessionExpiresAt)}</p>
            </div>
            <button
              className="btn min-h-11"
              type="button"
              disabled={busyKey !== null}
              onClick={() => void signOut()}
            >
              {busyKey === "signout" ? <span className="loading loading-spinner loading-sm" aria-hidden="true" /> : null}
              Sign out
            </button>
          </div>
          <div className="mt-4 rounded-box bg-base-200 p-4 text-sm">
            <span className="text-base-content/60">Published base</span>
            <div className="mt-1 break-all font-mono">{workbench.baseRelease.id} · {workbench.baseRelease.digest}</div>
          </div>
        </div>
      </section>

      {notice ? (
        <div
          className={`alert ${notice.kind === "error" ? "alert-error" : notice.kind === "success" ? "alert-success" : "alert-info"}`}
          role={notice.kind === "error" ? "alert" : "status"}
          aria-live="polite"
        >
          <span>{notice.message}</span>
        </div>
      ) : null}

      <section aria-labelledby="activation-orchestration-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="activation-orchestration-title">Controlled activation</h2>
            <p className="mt-1 text-sm text-base-content/65">Signed build · staging first · worker evidence · append-only audit</p>
          </div>
          <button
            className="btn min-h-11"
            type="button"
            disabled={activationLoading || busyKey !== null}
            onClick={() => void loadActivations()}
          >
            {activationLoading ? <span className="loading loading-spinner loading-sm" aria-hidden="true" /> : null}
            Refresh activations
          </button>
        </div>

        {activationLoading && !activationWorkbench ? (
          <div className="grid gap-3" aria-busy="true" aria-label="Loading activation queue">
            <div className="skeleton h-52 w-full" />
          </div>
        ) : activationLoadError ? (
          <div className="alert alert-error" role="alert">
            <div className="min-w-0 flex-1">
              <strong>Activation queue unavailable</strong>
              <p className="mt-1 text-sm">{activationLoadError}</p>
            </div>
            <button className="btn min-h-11" type="button" onClick={() => void loadActivations()}>Retry</button>
          </div>
        ) : activationWorkbench ? (
          <div className="grid gap-4">
            <div className={`alert ${activationWorkbench.availability.enabled ? "alert-info" : "alert-warning"}`} role="status">
              <div className="min-w-0">
                <strong>{activationWorkbench.availability.enabled ? "Activation controls are configured" : "Activation controls are disabled"}</strong>
                <p className="mt-1 text-sm">
                  Staging {activationWorkbench.availability.staging ? "on" : "off"} · Production {activationWorkbench.availability.production ? "on" : "off"} · Rollback {activationWorkbench.availability.rollback ? "on" : "off"} · Worker {activationWorkbench.availability.worker ? "on" : "off"}
                </p>
              </div>
            </div>

            <div className="rounded-box border border-base-300 bg-base-100 p-4 text-sm sm:p-5">
              <span className="text-base-content/55">Repository Published release</span>
              <p className="mt-1 break-all font-mono text-xs">{activationWorkbench.currentRelease.id} · {activationWorkbench.currentRelease.digest}</p>
              <p className="mt-2 text-xs text-base-content/60">Scheduling creates durable work only. A separately authenticated worker must deploy, invalidate every required cache tag, and pass smoke checks.</p>
            </div>

            {roles.has("publisher") ? (
              <div className="grid min-w-0 gap-4 xl:grid-cols-2">
                <section className="card card-border min-w-0 bg-base-100 shadow-none" aria-labelledby="schedule-activation-title">
                  <div className="card-body min-w-0 p-5 sm:p-7">
                    <h3 className="card-title" id="schedule-activation-title">Schedule a signed release</h3>
                    <p className="text-sm text-base-content/70">
                      Paste the complete Ed25519 provenance envelope produced by the trusted build. The browser cannot sign or change it.
                    </p>
                    <div className="grid gap-x-4 sm:grid-cols-2">
                      <fieldset className="fieldset">
                        <legend className="fieldset-legend">Environment</legend>
                        <select
                          className="select min-h-11 w-full"
                          value={activationEnvironment}
                          onChange={(event) => setActivationEnvironment(event.target.value as ActivationEnvironment)}
                        >
                          <option value="staging">Staging</option>
                          <option value="production">Production</option>
                        </select>
                      </fieldset>
                      <fieldset className="fieldset">
                        <legend className="fieldset-legend">Activation time (local)</legend>
                        <input
                          className="input min-h-11 w-full"
                          type="datetime-local"
                          value={activationAt}
                          onChange={(event) => setActivationAt(event.target.value)}
                        />
                      </fieldset>
                      <fieldset className="fieldset sm:col-span-2">
                        <legend className="fieldset-legend">Signed provenance JSON</legend>
                        <textarea
                          className="textarea min-h-52 w-full resize-y font-mono text-xs leading-relaxed"
                          autoComplete="off"
                          spellCheck={false}
                          maxLength={16_000}
                          placeholder={'{\n  "payload": { "environment": "staging" },\n  "algorithm": "ed25519",\n  "signature": "…"\n}'}
                          value={provenanceText}
                          onChange={(event) => setProvenanceText(event.target.value)}
                        />
                      </fieldset>
                      <fieldset className="fieldset sm:col-span-2">
                        <legend className="fieldset-legend">Operator note (optional)</legend>
                        <textarea
                          className="textarea min-h-24 w-full resize-y"
                          maxLength={500}
                          placeholder="Operational context for this activation (10–500 characters when provided)."
                          value={activationNote}
                          onChange={(event) => setActivationNote(event.target.value)}
                        />
                      </fieldset>
                    </div>
                    {!activationEnvironmentAvailable ? (
                      <div className="alert alert-warning py-3 text-sm" role="status">
                        <span>{activationEnvironment} activation is disabled in this environment.</span>
                      </div>
                    ) : activationEnvironment === "production" ? (
                      <div className="alert alert-info py-3 text-sm" role="note">
                        <span>Production requires a matching successful Staging activation from the last seven days.</span>
                      </div>
                    ) : null}
                    <div className="card-actions justify-end">
                      <button
                        className="btn btn-primary min-h-11"
                        type="button"
                        disabled={
                          busyKey !== null ||
                          !activationEnvironmentAvailable ||
                          !canonicalLocalTime(activationAt) ||
                          !provenanceText.trim() ||
                          (activationNote.trim().length > 0 && activationNote.trim().replace(/\s+/g, " ").length < 10)
                        }
                        onClick={() => void scheduleReleaseActivation()}
                      >
                        {busyKey === "activation-schedule" ? <span className="loading loading-spinner loading-sm" aria-hidden="true" /> : null}
                        Schedule signed deployment
                      </button>
                    </div>
                  </div>
                </section>

                <section className="card card-border min-w-0 bg-base-100 shadow-none" aria-labelledby="schedule-rollback-title">
                  <div className="card-body min-w-0 p-5 sm:p-7">
                    <h3 className="card-title" id="schedule-rollback-title">Schedule a safe rollback</h3>
                    <p className="text-sm text-base-content/70">
                      Rollback creates a new production activation that reuses an earlier verified target. It never rewrites deployment history.
                    </p>
                    <div className="rounded-box bg-base-200 p-4 text-sm">
                      <span className="text-base-content/55">Active production plan</span>
                      <p className="mt-1 break-all font-mono text-xs">{activeActivationPlan ? `${activeActivationPlan.id} · ${activeActivationPlan.target.releaseId}` : "No successful production pointer"}</p>
                    </div>
                    <fieldset className="fieldset">
                      <legend className="fieldset-legend">Earlier successful target</legend>
                      <select
                        className="select min-h-11 w-full"
                        value={rollbackTargetId}
                        onChange={(event) => setRollbackTargetId(event.target.value)}
                      >
                        <option value="">Select a production plan</option>
                        {rollbackCandidates.map((plan) => (
                          <option value={plan.id} key={plan.id}>{plan.target.releaseId} · {plan.target.buildId}</option>
                        ))}
                      </select>
                    </fieldset>
                    <fieldset className="fieldset">
                      <legend className="fieldset-legend">Rollback time (local)</legend>
                      <input
                        className="input min-h-11 w-full"
                        type="datetime-local"
                        value={rollbackAt}
                        onChange={(event) => setRollbackAt(event.target.value)}
                      />
                    </fieldset>
                    <fieldset className="fieldset">
                      <legend className="fieldset-legend">Rollback reason</legend>
                      <textarea
                        className="textarea min-h-28 w-full resize-y"
                        maxLength={500}
                        placeholder="Describe the production symptom and why this earlier target is safe."
                        value={rollbackReason}
                        onChange={(event) => setRollbackReason(event.target.value)}
                      />
                      <p className="label whitespace-normal">Required · 10–500 normalized characters · schedule window up to 24 hours.</p>
                    </fieldset>
                    {!activationWorkbench.availability.rollback ? (
                      <div className="alert alert-warning py-3 text-sm" role="status"><span>Rollback is disabled in this environment.</span></div>
                    ) : rollbackCandidates.length === 0 ? (
                      <div className="alert alert-soft py-3 text-sm" role="status"><span>No eligible earlier production target is available.</span></div>
                    ) : null}
                    <div className="card-actions justify-end">
                      <button
                        className="btn btn-error min-h-11"
                        type="button"
                        disabled={
                          busyKey !== null ||
                          !activationWorkbench.availability.rollback ||
                          !rollbackTargetId ||
                          !canonicalLocalTime(rollbackAt) ||
                          rollbackReason.trim().replace(/\s+/g, " ").length < 10
                        }
                        onClick={() => void scheduleRollback()}
                      >
                        {busyKey === "activation-rollback" ? <span className="loading loading-spinner loading-sm" aria-hidden="true" /> : null}
                        Schedule rollback
                      </button>
                    </div>
                  </div>
                </section>
              </div>
            ) : (
              <div className="alert alert-soft" role="note">
                <span>Activation history is read-only for this operator. Only the Publisher role can schedule or cancel work.</span>
              </div>
            )}

            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h3>Activation queue and history</h3>
                <span className="badge badge-lg">{activationWorkbench.plans.length} {activationWorkbench.plans.length === 1 ? "plan" : "plans"}</span>
              </div>
              {activationWorkbench.plans.length === 0 ? (
                <div className="alert alert-soft" role="status"><span>No activation plan exists in this environment.</span></div>
              ) : (
                <ul className="list gap-4 bg-transparent p-0" aria-label="Content activation plans">
                  {activationWorkbench.plans.map((plan) => {
                    const cancelReason = cancelReasons[plan.id] ?? "";
                    const canCancel = roles.has("publisher") && plan.state === "scheduled";
                    return (
                      <li className="list-row block min-w-0 rounded-box border border-base-300 bg-base-100 p-0" key={plan.id}>
                        <article className="card min-w-0 shadow-none" aria-labelledby={`${plan.id}-activation-title`}>
                          <div className="card-body min-w-0 gap-4 p-5 sm:p-7">
                            <header className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                              <div className="min-w-0">
                                <p className="text-xs font-medium uppercase tracking-wider text-base-content/55">{plan.environment} · {plan.kind}</p>
                                <h4 className="card-title mt-1 break-all text-lg" id={`${plan.id}-activation-title`}>{plan.target.releaseId}</h4>
                                <p className="mt-1 break-all font-mono text-xs text-base-content/60">{plan.id} · revision {plan.revision}</p>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {activationWorkbench.activePlanId === plan.id ? <span className="badge badge-primary badge-lg">Active</span> : null}
                                <span className={`badge badge-lg capitalize ${activationStateBadge(plan.state)}`}>{plan.state}</span>
                              </div>
                            </header>
                            <dl className="grid min-w-0 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                              <div><dt className="text-base-content/55">Activate at</dt><dd className="mt-1">{formattedDate(plan.activateAt)}</dd></div>
                              <div><dt className="text-base-content/55">Scheduled by</dt><dd className="mt-1 font-medium">{plan.scheduledBy}</dd></div>
                              <div><dt className="text-base-content/55">Build</dt><dd className="mt-1 break-all font-mono text-xs">{plan.target.buildId}</dd></div>
                              <div className="sm:col-span-2 lg:col-span-3"><dt className="text-base-content/55">Source revision</dt><dd className="mt-1 break-all font-mono text-xs">{plan.target.sourceRevision}</dd></div>
                              <div className="sm:col-span-2 lg:col-span-3"><dt className="text-base-content/55">Content digest</dt><dd className="mt-1 break-all font-mono text-xs">{plan.target.contentDigest}</dd></div>
                              <div className="sm:col-span-2 lg:col-span-3"><dt className="text-base-content/55">Provenance</dt><dd className="mt-1 break-all font-mono text-xs">{plan.provenance.algorithm} · {plan.provenance.digest}</dd></div>
                            </dl>
                            {plan.note ? <p className="rounded-box bg-base-200 p-3 text-sm">{plan.note}</p> : null}
                            {plan.success ? (
                              <div className="alert alert-success items-start" role="status">
                                <div className="min-w-0">
                                  <strong>Deployment, cache invalidation, and smoke checks passed</strong>
                                  <p className="mt-1 break-all text-sm">{plan.success.baseUrl} · {plan.success.providerDeploymentId}</p>
                                  <p className="mt-1 text-xs">Smoke checked {formattedDate(plan.success.smokeCheckedAt)}</p>
                                </div>
                              </div>
                            ) : plan.failure ? (
                              <div className="alert alert-error items-start" role="alert">
                                <div className="min-w-0"><strong>{plan.failure.code}</strong><p className="mt-1 text-sm">{plan.failure.summary}</p></div>
                              </div>
                            ) : plan.cancellation ? (
                              <div className="alert alert-soft items-start" role="status">
                                <div className="min-w-0"><strong>Cancelled by {plan.cancellation.actor}</strong><p className="mt-1 text-sm">{plan.cancellation.reason}</p></div>
                              </div>
                            ) : plan.claim ? (
                              <div className="alert alert-warning items-start" role="status">
                                <div><strong>Claimed by deployment worker</strong><p className="mt-1 text-sm">Lease ends {formattedDate(plan.claim.leaseExpiresAt)}</p></div>
                              </div>
                            ) : null}
                            <details className="collapse collapse-arrow border border-base-300 bg-base-100">
                              <summary className="collapse-title min-h-11 font-medium">Activation audit</summary>
                              <ol className="collapse-content grid gap-2" aria-label={`${plan.target.releaseId} activation events`}>
                                {plan.events.map((event) => (
                                  <li className="rounded-box border border-base-300 p-3 text-sm" key={`${event.sequence}:${event.at}`}>
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <strong className="capitalize">{event.action}</strong>
                                      <time className="text-xs text-base-content/60" dateTime={event.at}>{formattedDate(event.at)}</time>
                                    </div>
                                    <p className="mt-1 text-xs text-base-content/65">{event.actor} · {event.fromState ?? "new"} → {event.toState}</p>
                                    {event.note ? <p className="mt-2">{event.note}</p> : null}
                                  </li>
                                ))}
                              </ol>
                            </details>
                            {canCancel ? (
                              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                                <fieldset className="fieldset min-w-0">
                                  <legend className="fieldset-legend">Cancellation reason</legend>
                                  <textarea
                                    className="textarea min-h-24 w-full resize-y"
                                    maxLength={500}
                                    placeholder="Explain why this scheduled activation must not run."
                                    value={cancelReason}
                                    onChange={(event) => setCancelReasons((current) => ({ ...current, [plan.id]: event.target.value }))}
                                  />
                                </fieldset>
                                <button
                                  className="btn btn-error min-h-11"
                                  type="button"
                                  disabled={busyKey !== null || cancelReason.trim().replace(/\s+/g, " ").length < 10}
                                  onClick={() => void cancelActivation(plan)}
                                >
                                  {busyKey === `${plan.id}:activation:cancel` ? <span className="loading loading-spinner loading-sm" aria-hidden="true" /> : null}
                                  Cancel schedule
                                </button>
                              </div>
                            ) : null}
                            <p className="text-xs text-base-content/55">The browser projection intentionally excludes the raw Ed25519 signature, worker request ID, and claim capability.</p>
                          </div>
                        </article>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </section>

      {roles.has("editor") ? (
        <section className="card card-border bg-base-100 shadow-none" aria-labelledby="draft-import-title">
          <div className="card-body p-5 sm:p-7">
            <h2 className="card-title" id="draft-import-title">Import intentional Draft</h2>
            <p className="text-sm text-base-content/70">
              Paste the exact artifact emitted by <code>content:draft</code>. The base release, digest, preparer, source revision, and six-domain order are validated again on the server.
            </p>
            <fieldset className="fieldset mt-2">
              <legend className="fieldset-legend">Source Git revision</legend>
              <input
                className="input min-h-11 w-full font-mono"
                type="text"
                inputMode="text"
                autoComplete="off"
                spellCheck={false}
                maxLength={64}
                placeholder="40 or 64 lowercase hexadecimal characters"
                value={sourceRevision}
                onChange={(event) => setSourceRevision(event.target.value)}
              />
            </fieldset>
            <fieldset className="fieldset">
              <legend className="fieldset-legend">Draft artifact JSON</legend>
              <textarea
                className="textarea min-h-56 w-full resize-y font-mono text-xs leading-relaxed"
                autoComplete="off"
                spellCheck={false}
                placeholder={'{\n  "schemaVersion": "content-release-draft-artifact-v1"\n}' }
                value={artifactText}
                onChange={(event) => setArtifactText(event.target.value)}
              />
              <p className="label whitespace-normal">Maximum request size: 512 KiB. Clean or stale Drafts fail closed.</p>
            </fieldset>
            <div className="card-actions justify-end">
              <button
                className="btn btn-primary min-h-11"
                type="button"
                disabled={busyKey !== null || !artifactText.trim() || !/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(sourceRevision)}
                onClick={() => void importDraft()}
              >
                {busyKey === "import" ? <span className="loading loading-spinner loading-sm" aria-hidden="true" /> : null}
                Import Draft
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {roles.has("editor") ? (
        <section className="card card-border bg-base-100 shadow-none" aria-labelledby="asset-intake-title">
          <div className="card-body p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="card-title" id="asset-intake-title">Private asset intake</h2>
              <span className="badge badge-outline">PNG or static SVG · 1 MiB</span>
            </div>
            <p className="text-sm text-base-content/70">
              Upload source evidence for independent visual and licence review. The server creates the only browser-visible PNG preview; approval does not register, activate, or publish the asset.
            </p>
            <div className="grid gap-x-4 sm:grid-cols-2">
              <fieldset className="fieldset sm:col-span-2">
                <legend className="fieldset-legend">Source file</legend>
                <input
                  className="file-input min-h-11 w-full"
                  id="content-asset-file"
                  type="file"
                  accept=".png,.svg,image/png,image/svg+xml"
                  aria-describedby="content-asset-file-help"
                  onChange={(event) => setAssetFile(event.target.files?.[0] ?? null)}
                />
                <p className="label whitespace-normal" id="content-asset-file-help">
                  Raw SVG is never injected into this page or exposed through a download endpoint.
                </p>
              </fieldset>
              <fieldset className="fieldset">
                <legend className="fieldset-legend">Flag code</legend>
                <input
                  className="input min-h-11 w-full font-mono lowercase"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={2}
                  placeholder="pt"
                  value={assetForm.flagCode}
                  onChange={(event) => setAssetForm((current) => ({ ...current, flagCode: event.target.value.toLowerCase() }))}
                />
              </fieldset>
              <fieldset className="fieldset">
                <legend className="fieldset-legend">Internal title</legend>
                <input
                  className="input min-h-11 w-full"
                  type="text"
                  autoComplete="off"
                  maxLength={80}
                  placeholder="Portugal official emblem source"
                  value={assetForm.title}
                  onChange={(event) => setAssetForm((current) => ({ ...current, title: event.target.value }))}
                />
              </fieldset>
              <fieldset className="fieldset sm:col-span-2">
                <legend className="fieldset-legend">Authoritative HTTPS source</legend>
                <input
                  className="input min-h-11 w-full"
                  type="url"
                  autoComplete="url"
                  maxLength={2048}
                  placeholder="https://authority.example/flag.svg"
                  value={assetForm.sourceUrl}
                  onChange={(event) => setAssetForm((current) => ({ ...current, sourceUrl: event.target.value }))}
                />
              </fieldset>
              <fieldset className="fieldset">
                <legend className="fieldset-legend">Publisher</legend>
                <input
                  className="input min-h-11 w-full"
                  type="text"
                  autoComplete="organization"
                  maxLength={160}
                  placeholder="Publishing authority"
                  value={assetForm.publisher}
                  onChange={(event) => setAssetForm((current) => ({ ...current, publisher: event.target.value }))}
                />
              </fieldset>
              <fieldset className="fieldset">
                <legend className="fieldset-legend">Retrieved (UTC)</legend>
                <input
                  className="input min-h-11 w-full"
                  type="date"
                  max={new Date().toISOString().slice(0, 10)}
                  value={assetForm.retrievedAt}
                  onChange={(event) => setAssetForm((current) => ({ ...current, retrievedAt: event.target.value }))}
                />
              </fieldset>
              <fieldset className="fieldset sm:col-span-2">
                <legend className="fieldset-legend">Licence name</legend>
                <input
                  className="input min-h-11 w-full"
                  type="text"
                  autoComplete="off"
                  maxLength={160}
                  placeholder="Licence or legal notice name"
                  value={assetForm.licenseName}
                  onChange={(event) => setAssetForm((current) => ({ ...current, licenseName: event.target.value }))}
                />
              </fieldset>
              <fieldset className="fieldset">
                <legend className="fieldset-legend">SPDX ID (optional)</legend>
                <input
                  className="input min-h-11 w-full font-mono"
                  type="text"
                  autoComplete="off"
                  maxLength={64}
                  placeholder="CC-BY-4.0"
                  value={assetForm.licenseSpdxId}
                  onChange={(event) => setAssetForm((current) => ({ ...current, licenseSpdxId: event.target.value }))}
                />
              </fieldset>
              <fieldset className="fieldset">
                <legend className="fieldset-legend">Licence evidence URL (optional)</legend>
                <input
                  className="input min-h-11 w-full"
                  type="url"
                  autoComplete="url"
                  maxLength={2048}
                  placeholder="https://authority.example/legal"
                  value={assetForm.licenseUrl}
                  onChange={(event) => setAssetForm((current) => ({ ...current, licenseUrl: event.target.value }))}
                />
              </fieldset>
              <fieldset className="fieldset sm:col-span-2">
                <legend className="fieldset-legend">Licence notice (optional)</legend>
                <textarea
                  className="textarea min-h-24 w-full resize-y"
                  maxLength={1000}
                  placeholder="Attribution or reuse constraints for the reviewer."
                  value={assetForm.licenseNotice}
                  onChange={(event) => setAssetForm((current) => ({ ...current, licenseNotice: event.target.value }))}
                />
                <p className="label whitespace-normal">At least one SPDX ID or licence evidence URL is required.</p>
              </fieldset>
            </div>
            <div className="card-actions justify-end">
              <button
                className="btn btn-primary min-h-11"
                type="button"
                disabled={
                  busyKey !== null ||
                  !assetFile ||
                  !/^[a-z]{2}$/.test(assetForm.flagCode) ||
                  assetForm.title.trim().length < 3 ||
                  !assetForm.sourceUrl.startsWith("https://") ||
                  !assetForm.publisher.trim() ||
                  !assetForm.retrievedAt ||
                  !assetForm.licenseName.trim() ||
                  (!assetForm.licenseSpdxId.trim() && !assetForm.licenseUrl.startsWith("https://"))
                }
                onClick={() => void uploadAsset()}
              >
                {busyKey === "asset-upload" ? <span className="loading loading-spinner loading-sm" aria-hidden="true" /> : null}
                Upload to private intake
              </button>
            </div>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="asset-queue-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="asset-queue-title">Asset review queue</h2>
            <p className="mt-1 text-sm text-base-content/65">Private source evidence · safe PNG previews · up to 50 records</p>
          </div>
          <span className="badge badge-lg">
            {assetWorkbench?.assets.length ?? 0} {(assetWorkbench?.assets.length ?? 0) === 1 ? "asset" : "assets"}
          </span>
        </div>

        {assetLoading ? (
          <div className="grid gap-3" aria-busy="true" aria-label="Loading asset intake queue">
            <div className="skeleton h-44 w-full" />
          </div>
        ) : assetLoadError ? (
          <div className="alert alert-error" role="alert">
            <div className="min-w-0 flex-1">
              <strong>Asset queue unavailable</strong>
              <p className="mt-1 text-sm">{assetLoadError}</p>
            </div>
            <button className="btn min-h-11" type="button" onClick={() => void loadAssets()}>Retry</button>
          </div>
        ) : !assetWorkbench || assetWorkbench.assets.length === 0 ? (
          <div className="alert alert-soft" role="status">
            <span>No private asset has been uploaded in this environment.</span>
          </div>
        ) : (
          <ul className="list gap-4 bg-transparent p-0" aria-label="Content asset review records">
            {assetWorkbench.assets.map((asset) => {
              const canSubmit = asset.state === "draft" && roles.has("editor") && asset.uploader === workbench.operator.actor;
              const canApprove = asset.state === "review" && roles.has("reviewer") && asset.uploader !== workbench.operator.actor;
              const canReject = (asset.state === "review" || asset.state === "approved") && roles.has("reviewer");
              const note = assetRejectNotes[asset.id] ?? "";
              const checks = assetChecks[asset.id] ?? { visual: false, license: false };
              const registrationFile = registrationFiles[asset.id] ?? null;
              const hasLiveRegistration = registrationWorkbench?.registrations.some((registration) =>
                registration.source.assetId === asset.id && registration.state !== "rejected") ?? false;
              return (
                <li className="list-row block rounded-box border border-base-300 bg-base-100 p-0" key={asset.id}>
                  <article className="card shadow-none" aria-labelledby={`${asset.id}-asset-title`}>
                    <div className="card-body gap-5 p-5 sm:p-7">
                      <header className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                        <div className="min-w-0">
                          <p className="text-xs font-medium uppercase tracking-wider text-base-content/55">{asset.evidence.flagCode} · {asset.evidence.purpose.replaceAll("-", " ")}</p>
                          <h3 className="card-title mt-1 break-words text-lg" id={`${asset.id}-asset-title`}>{asset.evidence.title}</h3>
                          <p className="mt-1 break-all font-mono text-xs text-base-content/60">{asset.id} · revision {asset.revision}</p>
                        </div>
                        <span className={`badge badge-lg capitalize ${stateBadge(asset.state)}`}>{asset.state}</span>
                      </header>

                      <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
                        <figure className="grid min-h-48 place-items-center overflow-hidden rounded-box border border-base-300 bg-base-200 p-3">
                          {/* The endpoint always returns server-rasterized PNG, never the raw upload. */}
                          <img
                            className="max-h-72 w-full object-contain"
                            src={asset.previewPath}
                            alt={`Safe PNG preview for ${asset.evidence.title}`}
                            loading="lazy"
                          />
                        </figure>
                        <dl className="grid min-w-0 gap-3 text-sm sm:grid-cols-2">
                          <div><dt className="text-base-content/55">Uploader</dt><dd className="mt-1 font-medium">{asset.uploader}</dd></div>
                          <div><dt className="text-base-content/55">Approved by</dt><dd className="mt-1 font-medium">{asset.approvedBy ?? "—"}</dd></div>
                          <div><dt className="text-base-content/55">File</dt><dd className="mt-1 break-all">{asset.evidence.filename}</dd></div>
                          <div><dt className="text-base-content/55">Type & dimensions</dt><dd className="mt-1">{asset.evidence.mimeType} · {asset.evidence.width}×{asset.evidence.height}</dd></div>
                          <div><dt className="text-base-content/55">Source publisher</dt><dd className="mt-1">{asset.evidence.source.publisher}</dd></div>
                          <div><dt className="text-base-content/55">Retrieved</dt><dd className="mt-1">{asset.evidence.source.retrievedAt}</dd></div>
                          <div className="sm:col-span-2"><dt className="text-base-content/55">Source</dt><dd className="mt-1 break-all"><a className="link" href={asset.evidence.source.url} target="_blank" rel="noreferrer">{asset.evidence.source.url}</a></dd></div>
                          <div className="sm:col-span-2"><dt className="text-base-content/55">Licence</dt><dd className="mt-1">{asset.evidence.source.license.name}{asset.evidence.source.license.spdxId ? ` · ${asset.evidence.source.license.spdxId}` : ""}</dd></div>
                          {asset.evidence.source.license.url ? <div className="sm:col-span-2"><dt className="text-base-content/55">Licence evidence</dt><dd className="mt-1 break-all"><a className="link" href={asset.evidence.source.license.url} target="_blank" rel="noreferrer">{asset.evidence.source.license.url}</a></dd></div> : null}
                          {asset.evidence.source.license.notice ? <div className="sm:col-span-2"><dt className="text-base-content/55">Notice</dt><dd className="mt-1 whitespace-pre-wrap">{asset.evidence.source.license.notice}</dd></div> : null}
                          <div className="sm:col-span-2"><dt className="text-base-content/55">Source digest</dt><dd className="mt-1 break-all font-mono text-xs">{asset.evidence.sourceDigest}</dd></div>
                          <div className="sm:col-span-2"><dt className="text-base-content/55">Preview digest</dt><dd className="mt-1 break-all font-mono text-xs">{asset.evidence.previewDigest}</dd></div>
                        </dl>
                      </div>

                      <details className="collapse collapse-arrow border border-base-300 bg-base-100">
                        <summary className="collapse-title min-h-11 font-medium">Intake audit</summary>
                        <ol className="collapse-content grid gap-2" aria-label={`${asset.evidence.title} asset events`}>
                          {asset.events.map((event) => (
                            <li className="rounded-box border border-base-300 p-3 text-sm" key={`${event.sequence}:${event.requestId}`}>
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <strong className="capitalize">{event.action}</strong>
                                <time className="text-xs text-base-content/60" dateTime={event.at}>{formattedDate(event.at)}</time>
                              </div>
                              <p className="mt-1 text-xs text-base-content/65">{event.actor} · {event.fromState ?? "new"} → {event.toState}</p>
                              {event.visualChecked === true && event.licenseChecked === true ? <p className="mt-2">Visual and licence checks recorded.</p> : null}
                              {event.note ? <p className="mt-2">{event.note}</p> : null}
                            </li>
                          ))}
                        </ol>
                      </details>

                      {canApprove ? (
                        <fieldset className="fieldset">
                          <legend className="fieldset-legend">Independent review checks</legend>
                          <label className="label min-h-11 cursor-pointer justify-start gap-3 whitespace-normal">
                            <input
                              className="checkbox"
                              type="checkbox"
                              checked={checks.visual}
                              onChange={(event) => setAssetChecks((current) => ({ ...current, [asset.id]: { ...checks, visual: event.target.checked } }))}
                            />
                            The safe PNG preview matches the intended official source.
                          </label>
                          <label className="label min-h-11 cursor-pointer justify-start gap-3 whitespace-normal">
                            <input
                              className="checkbox"
                              type="checkbox"
                              checked={checks.license}
                              onChange={(event) => setAssetChecks((current) => ({ ...current, [asset.id]: { ...checks, license: event.target.checked } }))}
                            />
                            The licence evidence and reuse constraints were checked.
                          </label>
                        </fieldset>
                      ) : null}

                      {canReject ? (
                        <fieldset className="fieldset">
                          <legend className="fieldset-legend">Asset rejection reason</legend>
                          <textarea
                            className="textarea min-h-24 w-full resize-y"
                            maxLength={500}
                            placeholder="Explain the concrete source, visual, or licence correction required."
                            value={note}
                            onChange={(event) => setAssetRejectNotes((current) => ({ ...current, [asset.id]: event.target.value }))}
                          />
                          <p className="label">{note.trim().replace(/\s+/g, " ").length}/500 normalized characters</p>
                        </fieldset>
                      ) : null}

                      {asset.state === "approved" && roles.has("editor") ? (
                        <fieldset className="fieldset rounded-box border border-base-300 bg-base-200 p-4">
                          <legend className="fieldset-legend">Prepare structured registration</legend>
                          <input
                            id={`content-registration-file-${asset.id}`}
                            className="file-input w-full"
                            type="file"
                            accept=".json,application/json"
                            disabled={hasLiveRegistration || busyKey !== null}
                            onChange={(event) => setRegistrationFiles((current) => ({
                              ...current,
                              [asset.id]: event.target.files?.[0] ?? null,
                            }))}
                          />
                          <p className="label whitespace-normal">
                            Upload strict 300×180 <code>flag-path-asset-geometry-v1</code> JSON. Source and licence evidence are copied from this exact approved revision.
                          </p>
                          <button
                            className="btn min-h-11 sm:self-end"
                            type="button"
                            disabled={busyKey !== null || hasLiveRegistration || !registrationFile}
                            onClick={() => void prepareRegistration(asset)}
                          >
                            {busyKey === `${asset.id}:registration:prepare` ? <span className="loading loading-spinner loading-sm" aria-hidden="true" /> : null}
                            {hasLiveRegistration ? "Registration already prepared" : "Prepare registration candidate"}
                          </button>
                        </fieldset>
                      ) : null}

                      <div className="card-actions flex-wrap justify-end">
                        {canSubmit ? (
                          <button className="btn btn-primary min-h-11" type="button" disabled={busyKey !== null} onClick={() => void transitionAsset(asset, "submit")}>
                            {busyKey === `${asset.id}:asset:submit` ? <span className="loading loading-spinner loading-sm" aria-hidden="true" /> : null}
                            Submit asset for review
                          </button>
                        ) : null}
                        {canApprove ? (
                          <button className="btn btn-success min-h-11" type="button" disabled={busyKey !== null || !checks.visual || !checks.license} onClick={() => void transitionAsset(asset, "approve")}>
                            {busyKey === `${asset.id}:asset:approve` ? <span className="loading loading-spinner loading-sm" aria-hidden="true" /> : null}
                            Approve reviewed asset
                          </button>
                        ) : null}
                        {canReject ? (
                          <button className="btn btn-error min-h-11" type="button" disabled={busyKey !== null || note.trim().replace(/\s+/g, " ").length < 10} onClick={() => void transitionAsset(asset, "reject")}>
                            {busyKey === `${asset.id}:asset:reject` ? <span className="loading loading-spinner loading-sm" aria-hidden="true" /> : null}
                            Reject with reason
                          </button>
                        ) : null}
                        {asset.state === "approved" ? (
                          <span className="alert alert-success min-h-11 w-full py-2 text-sm sm:w-auto" role="status">
                            Source review complete. Registration, release approval, activation, and publication remain separate gates.
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="registration-queue-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="registration-queue-title">Reviewed asset registrations</h2>
            <p className="mt-1 text-sm text-base-content/65">
              Approved source → structured geometry → independent review → repository bundle
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge badge-lg">
              {registrationWorkbench?.registrations.length ?? 0} registrations
            </span>
            <button
              className="btn min-h-11"
              type="button"
              disabled={registrationLoading || busyKey !== null}
              onClick={() => void loadRegistrations()}
            >
              {registrationLoading ? <span className="loading loading-spinner loading-sm" aria-hidden="true" /> : null}
              Refresh registrations
            </button>
          </div>
        </div>

        {registrationLoading && !registrationWorkbench ? (
          <div className="grid gap-3" aria-busy="true" aria-label="Loading asset registrations">
            <div className="skeleton h-40 w-full" />
          </div>
        ) : registrationLoadError ? (
          <div className="alert alert-error sm:alert-horizontal" role="alert">
            <div className="min-w-0 flex-1">
              <strong>Registration queue unavailable</strong>
              <p className="mt-1 text-sm">{registrationLoadError}</p>
            </div>
            <button className="btn min-h-11" type="button" onClick={() => void loadRegistrations()}>Retry</button>
          </div>
        ) : !registrationWorkbench || registrationWorkbench.registrations.length === 0 ? (
          <div className="alert alert-soft" role="status">
            <span>No structured registration has been prepared. An Editor can start from an approved source above.</span>
          </div>
        ) : (
          <ul className="list gap-4 bg-transparent p-0" aria-label="Reviewed asset registration records">
            {registrationWorkbench.registrations.map((registration) => {
              const sourceAvailable = registration.sourceStatus === "approved";
              const canSubmit = sourceAvailable && registration.state === "draft" && roles.has("editor") && registration.preparedBy === workbench.operator.actor;
              const canApprove = sourceAvailable && registration.state === "review" && roles.has("reviewer") && registration.preparedBy !== workbench.operator.actor;
              const canReject = sourceAvailable && (registration.state === "review" || registration.state === "approved") && roles.has("reviewer") && registration.preparedBy !== workbench.operator.actor;
              const note = registrationRejectNotes[registration.id] ?? "";
              const checks = registrationChecks[registration.id] ?? { geometry: false, license: false };
              return (
                <li className="list-row block rounded-box border border-base-300 bg-base-100 p-0" key={registration.id}>
                  <article className="card min-w-0 shadow-none" aria-labelledby={`${registration.id}-registration-title`}>
                    <div className="card-body min-w-0 gap-5 p-5 sm:p-7">
                      <header className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                        <div className="min-w-0">
                          <p className="text-xs font-medium uppercase tracking-wider text-base-content/55">{registration.flagCode} · revision {registration.assetRevision}</p>
                          <h3 className="card-title mt-1 break-all text-lg" id={`${registration.id}-registration-title`}>{registration.assetId}</h3>
                          <p className="mt-1 break-all font-mono text-xs text-base-content/60">{registration.id} · workflow revision {registration.revision}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <span className={`badge badge-lg capitalize ${stateBadge(registration.state)}`}>{registration.state}</span>
                          <span className={`badge badge-lg capitalize ${repositoryStatusBadge(registration.repositoryStatus)}`}>
                            {registration.repositoryStatus}
                          </span>
                        </div>
                      </header>

                      {!sourceAvailable ? (
                        <div className="alert alert-error" role="alert">
                          <span>The exact approved source revision is {registration.sourceStatus}. Preview, review, and bundle access are closed.</span>
                        </div>
                      ) : null}

                      <div className="grid min-w-0 gap-5 lg:grid-cols-2">
                        <figure className="min-w-0 flex-col items-stretch overflow-hidden rounded-box border border-base-300 bg-base-200 p-3">
                          <figcaption className="mb-2 text-sm font-medium">Approved source preview</figcaption>
                          <img
                            className="mx-auto max-h-72 w-full object-contain"
                            src={registration.sourcePreviewPath}
                            alt={`Approved source preview for ${registration.assetId}`}
                            loading="lazy"
                          />
                        </figure>
                        <figure className="min-w-0 flex-col items-stretch overflow-hidden rounded-box border border-base-300 bg-base-200 p-3">
                          <figcaption className="mb-2 text-sm font-medium">Structured candidate preview</figcaption>
                          <img
                            className="mx-auto max-h-72 w-full object-contain"
                            src={registration.previewPath}
                            alt={`Structured geometry preview for ${registration.assetId}`}
                            loading="lazy"
                          />
                        </figure>
                      </div>

                      <dl className="grid min-w-0 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                        <div><dt className="text-base-content/55">Prepared by</dt><dd className="mt-1 font-medium">{registration.preparedBy}</dd></div>
                        <div><dt className="text-base-content/55">Approved by</dt><dd className="mt-1 font-medium">{registration.approvedBy ?? "—"}</dd></div>
                        <div><dt className="text-base-content/55">Path layers</dt><dd className="mt-1">{registration.pathCount}</dd></div>
                        <div className="sm:col-span-2 lg:col-span-3"><dt className="text-base-content/55">Source intake</dt><dd className="mt-1 break-all font-mono text-xs">{registration.source.assetId} · revision {registration.source.revision}</dd></div>
                        <div className="sm:col-span-2 lg:col-span-3"><dt className="text-base-content/55">Geometry digest</dt><dd className="mt-1 break-all font-mono text-xs">{registration.geometryDigest}</dd></div>
                        {registration.artifactDigest ? <div className="sm:col-span-2 lg:col-span-3"><dt className="text-base-content/55">Repository artifact digest</dt><dd className="mt-1 break-all font-mono text-xs">{registration.artifactDigest}</dd></div> : null}
                      </dl>

                      <details className="collapse collapse-arrow border border-base-300 bg-base-100">
                        <summary className="collapse-title min-h-11 font-medium">Registration audit</summary>
                        <ol className="collapse-content grid gap-2" aria-label={`${registration.assetId} registration events`}>
                          {registration.events.map((event) => (
                            <li className="rounded-box border border-base-300 p-3 text-sm" key={`${event.sequence}:${event.requestId}`}>
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <strong className="capitalize">{event.action}</strong>
                                <time className="text-xs text-base-content/60" dateTime={event.at}>{formattedDate(event.at)}</time>
                              </div>
                              <p className="mt-1 text-xs text-base-content/65">{event.actor} · {event.fromState ?? "new"} → {event.toState}</p>
                              {event.geometryChecked === true && event.licenseChecked === true ? <p className="mt-2">Geometry and licence checks recorded.</p> : null}
                              {event.note ? <p className="mt-2">{event.note}</p> : null}
                            </li>
                          ))}
                        </ol>
                      </details>

                      {canApprove ? (
                        <fieldset className="fieldset">
                          <legend className="fieldset-legend">Independent registration checks</legend>
                          <label className="label min-h-11 cursor-pointer justify-start gap-3 whitespace-normal">
                            <input
                              className="checkbox"
                              type="checkbox"
                              checked={checks.geometry}
                              onChange={(event) => setRegistrationChecks((current) => ({
                                ...current,
                                [registration.id]: { ...checks, geometry: event.target.checked },
                              }))}
                            />
                            The complete structured candidate matches the approved source and preserves semantic scoring groups.
                          </label>
                          <label className="label min-h-11 cursor-pointer justify-start gap-3 whitespace-normal">
                            <input
                              className="checkbox"
                              type="checkbox"
                              checked={checks.license}
                              onChange={(event) => setRegistrationChecks((current) => ({
                                ...current,
                                [registration.id]: { ...checks, license: event.target.checked },
                              }))}
                            />
                            The exact source licence remains valid for repository registration.
                          </label>
                        </fieldset>
                      ) : null}

                      {canReject ? (
                        <fieldset className="fieldset">
                          <legend className="fieldset-legend">Registration rejection reason</legend>
                          <textarea
                            className="textarea min-h-24 w-full resize-y"
                            maxLength={500}
                            placeholder="Explain the concrete geometry, semantics, or licence correction required."
                            value={note}
                            onChange={(event) => setRegistrationRejectNotes((current) => ({
                              ...current,
                              [registration.id]: event.target.value,
                            }))}
                          />
                          <p className="label">{note.trim().replace(/\s+/g, " ").length}/500 normalized characters</p>
                        </fieldset>
                      ) : null}

                      {registration.repositoryStatus === "ready" && registration.bundlePath && sourceAvailable ? (
                        <div className="alert alert-info alert-vertical" role="status">
                          <strong>Reviewed bundle ready for explicit repository application</strong>
                          <p className="break-words text-sm">
                            Download the JSON, then run <code className="break-all">npm run content:asset:apply -- --bundle &lt;file&gt; --apply</code>. The command does not publish or activate content.
                          </p>
                        </div>
                      ) : registration.repositoryStatus === "registered" ? (
                        <div className="alert alert-success" role="status">
                          <span>This exact artifact is present in the reviewed local registry and can contribute real drift to the next Content Draft.</span>
                        </div>
                      ) : registration.repositoryStatus === "conflict" ? (
                        <div className="alert alert-error" role="alert">
                          <span>The current repository already contains a different asset ID or flag registration. Resolve the repository conflict before applying this bundle.</span>
                        </div>
                      ) : null}

                      <div className="card-actions flex-wrap justify-end">
                        {canSubmit ? (
                          <button className="btn min-h-11" type="button" disabled={busyKey !== null} onClick={() => void transitionRegistration(registration, "submit")}>
                            {busyKey === `${registration.id}:registration:submit` ? <span className="loading loading-spinner loading-sm" aria-hidden="true" /> : null}
                            Submit geometry for review
                          </button>
                        ) : null}
                        {canApprove ? (
                          <button className="btn btn-success min-h-11" type="button" disabled={busyKey !== null || !checks.geometry || !checks.license} onClick={() => void transitionRegistration(registration, "approve")}>
                            {busyKey === `${registration.id}:registration:approve` ? <span className="loading loading-spinner loading-sm" aria-hidden="true" /> : null}
                            Approve registration bundle
                          </button>
                        ) : null}
                        {canReject ? (
                          <button className="btn btn-error min-h-11" type="button" disabled={busyKey !== null || note.trim().replace(/\s+/g, " ").length < 10} onClick={() => void transitionRegistration(registration, "reject")}>
                            {busyKey === `${registration.id}:registration:reject` ? <span className="loading loading-spinner loading-sm" aria-hidden="true" /> : null}
                            Reject with reason
                          </button>
                        ) : null}
                        {registration.bundlePath && sourceAvailable ? (
                          <a className="btn min-h-11" href={registration.bundlePath} download>
                            Download private bundle
                          </a>
                        ) : null}
                      </div>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="review-queue-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="review-queue-title">Review queue</h2>
            <p className="mt-1 text-sm text-base-content/65">Newest changes first · up to 50 records</p>
          </div>
          <span className="badge badge-lg">
            {workbench.workflows.length} {workbench.workflows.length === 1 ? "record" : "records"}
          </span>
        </div>

        {workbench.workflows.length === 0 ? (
          <div className="alert alert-soft" role="status">
            <span>No Draft has been imported into this environment.</span>
          </div>
        ) : (
          <ul className="list gap-4 bg-transparent p-0" aria-label="Content release review records">
            {workbench.workflows.map((workflow) => {
              const canSubmit = workflow.state === "draft" && roles.has("editor") && workflow.preparedBy === workbench.operator.actor;
              const canApprove = workflow.state === "review" && roles.has("reviewer") && workflow.preparedBy !== workbench.operator.actor;
              const canReject = (workflow.state === "review" || workflow.state === "approved") && roles.has("reviewer");
              const note = rejectNotes[workflow.id] ?? "";
              return (
                <li className="list-row block rounded-box border border-base-300 bg-base-100 p-0" key={workflow.id}>
                  <article className="card shadow-none" aria-labelledby={`${workflow.id}-title`}>
                    <div className="card-body gap-5 p-5 sm:p-7">
                      <header className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                        <div className="min-w-0">
                          <h3 className="card-title break-all text-lg" id={`${workflow.id}-title`}>{workflow.id}</h3>
                          <p className="mt-1 text-xs text-base-content/60">Updated {formattedDate(workflow.updatedAt)} · revision {workflow.revision}</p>
                        </div>
                        <span className={`badge badge-lg capitalize ${stateBadge(workflow.state)}`}>{workflow.state}</span>
                      </header>

                      <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                        <div><dt className="text-base-content/55">Prepared by</dt><dd className="mt-1 font-medium">{workflow.preparedBy}</dd></div>
                        <div><dt className="text-base-content/55">Approved by</dt><dd className="mt-1 font-medium">{workflow.approvedBy ?? "—"}</dd></div>
                        <div><dt className="text-base-content/55">Source revision</dt><dd className="mt-1 break-all font-mono text-xs">{workflow.sourceRevision}</dd></div>
                        <div className="sm:col-span-2 lg:col-span-3"><dt className="text-base-content/55">Artifact digest</dt><dd className="mt-1 break-all font-mono text-xs">{workflow.artifactDigest}</dd></div>
                        <div className="sm:col-span-2 lg:col-span-3"><dt className="text-base-content/55">Content snapshot digest</dt><dd className="mt-1 break-all font-mono text-xs">{workflow.snapshotDigest}</dd></div>
                      </dl>

                      <details className="collapse collapse-arrow border border-base-300 bg-base-100">
                        <summary className="collapse-title min-h-11 font-medium">Review evidence and audit</summary>
                        <div className="collapse-content grid gap-5">
                          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {workflow.domainSummaries.map((summary) => (
                              <div className="rounded-box bg-base-200 p-3 text-sm" key={summary.key}>
                                <div className="flex items-center justify-between gap-2">
                                  <strong>{summary.label}</strong>
                                  <span className="badge badge-sm">{summary.itemCount}</span>
                                </div>
                                <p className="mt-1 break-all font-mono text-xs">{summary.version}</p>
                                <p className="mt-2 text-xs text-base-content/65">{summary.detail}</p>
                              </div>
                            ))}
                          </div>
                          <ol className="grid gap-2" aria-label={`${workflow.id} audit events`}>
                            {workflow.events.map((event) => (
                              <li className="rounded-box border border-base-300 p-3 text-sm" key={`${event.sequence}:${event.requestId}`}>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <strong className="capitalize">{event.action.replaceAll("-", " ")}</strong>
                                  <time className="text-xs text-base-content/60" dateTime={event.at}>{formattedDate(event.at)}</time>
                                </div>
                                <p className="mt-1 text-xs text-base-content/65">{event.actor} · {event.fromState ?? "new"} → {event.toState}</p>
                                {event.note ? <p className="mt-2">{event.note}</p> : null}
                              </li>
                            ))}
                          </ol>
                        </div>
                      </details>

                      {canReject ? (
                        <fieldset className="fieldset">
                          <legend className="fieldset-legend">Rejection reason</legend>
                          <textarea
                            className="textarea min-h-24 w-full resize-y"
                            maxLength={500}
                            placeholder="Explain the concrete correction required (10–500 characters)."
                            value={note}
                            onChange={(event) => setRejectNotes((current) => ({ ...current, [workflow.id]: event.target.value }))}
                          />
                          <p className="label">{note.trim().replace(/\s+/g, " ").length}/500 normalized characters</p>
                        </fieldset>
                      ) : null}

                      <div className="card-actions flex-wrap justify-end">
                        {canSubmit ? (
                          <button className="btn btn-primary min-h-11" type="button" disabled={busyKey !== null} onClick={() => void transition(workflow, "submit")}>
                            {busyKey === `${workflow.id}:submit` ? <span className="loading loading-spinner loading-sm" aria-hidden="true" /> : null}
                            Submit for review
                          </button>
                        ) : null}
                        {canApprove ? (
                          <button className="btn btn-success min-h-11" type="button" disabled={busyKey !== null} onClick={() => void transition(workflow, "approve")}>
                            {busyKey === `${workflow.id}:approve` ? <span className="loading loading-spinner loading-sm" aria-hidden="true" /> : null}
                            Approve Draft
                          </button>
                        ) : null}
                        {canReject ? (
                          <button
                            className="btn btn-error min-h-11"
                            type="button"
                            disabled={busyKey !== null || note.trim().replace(/\s+/g, " ").length < 10}
                            onClick={() => void transition(workflow, "reject")}
                          >
                            {busyKey === `${workflow.id}:reject` ? <span className="loading loading-spinner loading-sm" aria-hidden="true" /> : null}
                            Reject with reason
                          </button>
                        ) : null}
                        {workflow.state === "approved" ? (
                          <span className="alert alert-success min-h-11 w-full py-2 text-sm sm:w-auto" role="status">
                            Approved; publication remains a separate unavailable gate.
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        )}
      </section>

    </div>
  );
}
