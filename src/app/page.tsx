"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  Activity, ArrowDownRight, ArrowUpRight, Bell, Check, ChevronDown, ChevronLeft, ChevronRight,
  CircleAlert, Clock3, Copy, Database, ExternalLink, FileCode2, Globe2, KeyRound, LayoutDashboard,
  Link2, LockKeyhole, LogOut, Menu, Plus, RefreshCw, Search, Server, ShieldCheck, ShieldX,
  Smartphone, Sparkles, TerminalSquare, Trash2, Users, X, Zap,
} from "lucide-react";

type Section = "overview" | "projects" | "keys" | "devices" | "activity" | "trash" | "setup" | "freekeys";
type KeyStatus = "active" | "expired" | "revoked" | "banned";
type License = {
  id: string; key_code: string; hwid: string | null; status: KeyStatus; expires_at: string | null;
  max_devices?: number; note?: string; last_ip?: string | null; last_seen_at: string | null;
  created_at: string; project_id: string | null; project_name?: string | null;
};
type Project = {
  id: string; name: string; public_key: string; enabled: boolean; announcement: string;
  latest_version: string; update_url: string; auto_expire_days: number; expires_at: string | null;
  deleted_at: string | null; created_at: string; updated_at: string; license_count?: string;
};
type Device = {
  id: string; key_code: string; hwid: string; status: string; project_name: string | null;
  last_ip: string | null; last_seen_at: string | null; country_code: string | null;
};
type Country = { country_code: string; requests: string; keys_seen: string };
type AuditLog = {
  id: string; key_code: string; hwid: string | null; action: string; success: boolean;
  reason: string; ip_address: string | null; country_code?: string | null; project_name?: string | null; created_at: string;
};
type Metrics = { total: number; active: number; bound: number; expired_revoked: number; expired: number; revoked: number; banned: number };
type ProjectDraft = { name: string; enabled: boolean; announcement: string; latest_version: string; update_url: string; auto_expire_days: number };

const demoProjects: Project[] = [
  { id: "demo-1", name: "NIGHTFALL MOD MENU", public_key: "XKS_DEMO_PUBLIC_KEY_NOT_LIVE", enabled: true, announcement: "Nightfall v2.4 is online.", latest_version: "2.4.", update_url: "https://anwarmods.dynv6.net", auto_expire_days: 60, expires_at: new Date(Date.now() + 42 * 86400000).toISOString(), deleted_at: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), license_count: "42" },
  { id: "demo-2", name: "OBSIDIAN CLIENT", public_key: "XKS_DEMO_PUBLIC_KEY_SAMPLE", enabled: false, announcement: "Maintenance window.", latest_version: "1.8.0", update_url: "", auto_expire_days: 60, expires_at: new Date(Date.now() - 3 * 86400000).toISOString(), deleted_at: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), license_count: "18" },
];
const demoKeys: License[] = [
  { id: "d1", key_code: "XKS-NF-7DK4-92WX", hwid: "SM-A546E · 8b72…ca19", status: "active", expires_at: new Date(Date.now() + 19 * 86400000).toISOString(), note: "Nightfall · 30 days", last_seen_at: new Date(Date.now() - 3 * 60000).toISOString(), created_at: new Date(Date.now() - 12 * 86400000).toISOString(), project_id: "demo-1", project_name: "NIGHTFALL MOD MENU", last_ip: "103.22.41.18" },
];
const demoLogs: AuditLog[] = [
  { id: "1", key_code: "XKS-NF-7DK4-92WX", hwid: "SM-A546E · 8b72…ca19", action: "verify", success: true, reason: "License verified", ip_address: "103.22.41.18", country_code: "MA", project_name: "NIGHTFALL MOD MENU", created_at: new Date(Date.now() - 3 * 60000).toISOString() },
];
const demoDevices: Device[] = demoKeys.filter((key) => key.hwid).map((key, index) => ({
  id: key.id, key_code: key.key_code, hwid: key.hwid!, status: key.status, project_name: key.project_name ?? null,
  last_ip: key.last_ip ?? null, last_seen_at: key.last_seen_at, country_code: ["MA", "FR", "GB", "MA"][index] ?? null,
}));
const demoCountries: Country[] = [
  { country_code: "MA", requests: "184", keys_seen: "26" },
  { country_code: "FR", requests: "112", keys_seen: "18" },
];
const emptyMetrics: Metrics = { total: 0, active: 0, bound: 0, expired_revoked: 0, expired: 0, revoked: 0, banned: 0 };
const navItems: { id: Section; label: string; icon: ReactNode }[] = [
  { id: "overview", label: "Overview", icon: <LayoutDashboard size={17} /> },
  { id: "projects", label: "Projects", icon: <TerminalSquare size={17} /> },
  { id: "keys", label: "License Keys", icon: <KeyRound size={17} /> },
  { id: "devices", label: "Devices & HWIDs", icon: <Smartphone size={17} /> },
  { id: "activity", label: "Activity", icon: <Activity size={17} /> },
  { id: "trash", label: "Trash", icon: <Trash2 size={17} /> },
  { id: "setup", label: "Setup & Security", icon: <FileCode2 size={17} /> },
  { id: "freekeys", label: "Free Keys", icon: <Link2 size={17} /> },
];

function countryName(code: string | null | undefined) {
  if (!code) return "Unknown";
  try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code; }
  catch { return code; }
}
function dateText(value: string | null | undefined) {
  if (!value) return "Never";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(date);
}
function agoText(value: string | null | undefined) {
  if (!value) return "Never used";
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / 1440)}d ago`;
}
function expiryText(expiresAt: string | null) {
  if (!expiresAt) return "No auto-expiry";
  const ms = new Date(expiresAt).getTime() - Date.now();
  const days = Math.floor(Math.abs(ms) / 86400000);
  if (ms <= 0) return `Expired ${days}d ago`;
  return `Auto-expires in ${days}d`;
}
function isProjectExpired(project: Project) {
  return project.expires_at !== null && new Date(project.expires_at).getTime() <= Date.now();
}
function StatusPill({ status }: { status: string }) {
  const safeStatus = ["active", "expired", "revoked", "banned"].includes(status) ? status : "revoked";
  return <span className={`status-pill status-${safeStatus}`}><i />{safeStatus}</span>;
}
function CardTitle({ icon, eyebrow, title, detail }: { icon: ReactNode; eyebrow?: string; title: string; detail?: string }) {
  return <div className="card-title-row"><span className="card-title-icon">{icon}</span><div><small>{eyebrow ?? "CONTROL SURFACE"}</small><h2>{title}</h2>{detail && <p>{detail}</p>}</div></div>;
}
function Brand({ compact = false }: { compact?: boolean }) {
  return <div className={`brand-lockup ${compact ? "brand-compact" : ""}`}>
    <span className="brand-image"><img src="/xanouar-dragon.webp" alt="XANOUAR dragon emblem" /></span>
    <span className="brand-type"><b>XANOUAR <em>KEYAUTH</em></b><small>SQL LICENSE CONTROL</small></span>
  </div>;
}

export default function HomePage() {
  const [section, setSection] = useState<Section>("overview");
  const [booting, setBooting] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [panelLocked, setPanelLocked] = useState(false);
  const [lockReason, setLockReason] = useState("");
  const [unlockKey, setUnlockKey] = useState("");
  const [demo, setDemo] = useState(false);
  const [showMobileNav, setShowMobileNav] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [trashProjects, setTrashProjects] = useState<Project[]>([]);
  const [keys, setKeys] = useState<License[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [countries, setCountries] = useState<Country[]>([]);
  const [metrics, setMetrics] = useState<Metrics>(emptyMetrics);
  const [toast, setToast] = useState("");
  const [search, setSearch] = useState("");
  const [activitySearch, setActivitySearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [filteredTotal, setFilteredTotal] = useState(0);
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [showKeyForm, setShowKeyForm] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [projectExpiryDays, setProjectExpiryDays] = useState(60);
  const [expandedProjects, setExpandedProjects] = useState<Record<string, boolean>>({});
  const [projectDrafts, setProjectDrafts] = useState<Record<string, ProjectDraft>>({});
  const [keyForm, setKeyForm] = useState({ count: 1, projectId: "", prefix: "XKS", customKey: "", days: 30, lifetime: false, note: "" });

  // Free Keys State
  const [freeKeySettings, setFreeKeySettings] = useState<any>({ enabled: false, shortlink_template: "", key_duration_hours: 24, cooldown_hours: 24, daily_cap: 100, vpn_check_enabled: false });
  const [freeKeyTokens, setFreeKeyTokens] = useState<any[]>([]);
  const [freeKeyStats, setFreeKeyStats] = useState({ today_claimed: 0, daily_cap: 100 });

  const flash = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3200);
  }, []);

  const loadDashboard = useCallback(async (keySearch = "", keyStatus = "all", activityQuery = "", keyPage = 1) => {
    const keyParams = new URLSearchParams({ search: keySearch, status: keyStatus, limit: "100", page: String(keyPage) });
    const responses = await Promise.all([
      fetch(`/api/admin/keys?${keyParams}`, { cache: "no-store" }),
      fetch(`/api/admin/logs?search=${encodeURIComponent(activityQuery)}&limit=120`, { cache: "no-store" }),
      fetch("/api/admin/projects", { cache: "no-store" }),
      fetch("/api/admin/projects?trash=true", { cache: "no-store" }),
      fetch("/api/admin/devices", { cache: "no-store" }),
    ]);
    if (responses.some((response) => response.status === 401)) { setAuthenticated(false); throw new Error("SESSION_EXPIRED"); }
    if (responses.some((response) => response.status === 423)) { setPanelLocked(true); throw new Error("PANEL_LOCKED"); }
    const data = await Promise.all(responses.map(async (response) => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not load dashboard data.");
      return body;
    }));
    const [keyData, logData, projectData, trashData, deviceData] = data;
    setKeys(keyData.keys ?? []);
    setLogs(logData.logs ?? []);
    setProjects(projectData.projects ?? []);
    setTrashProjects(trashData.projects ?? []);
    setDevices(deviceData.devices ?? []);
    setCountries(deviceData.countries ?? []);
    const raw = keyData.metrics ?? {};
    setMetrics({ total: Number(raw.total ?? 0), active: Number(raw.active ?? 0), bound: Number(raw.bound ?? 0), expired_revoked: Number(raw.expired_revoked ?? 0), expired: Number(raw.expired ?? 0), revoked: Number(raw.revoked ?? 0), banned: Number(raw.banned ?? 0) });
    setPageCount(Number(keyData.pagination?.pageCount ?? 1));
    setFilteredTotal(Number(keyData.pagination?.total ?? 0));
  }, []);

  const loadFreeKeys = useCallback(async () => {
    if (demo) return;
    try {
      const res = await fetch("/api/admin/freekeys", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setFreeKeySettings(data.settings);
        setFreeKeyTokens(data.tokens);
        setFreeKeyStats(data.stats);
      }
    } catch (e) { console.error("Failed to load free key data", e); }
  }, [demo]);

  useEffect(() => {
    fetch("/api/admin/session", { cache: "no-store" })
      .then(async (response) => response.json())
      .then(async (data) => {
        setConfigured(Boolean(data.configured));
        setPanelLocked(Boolean(data.locked));
        setLockReason(String(data.lockReason ?? ""));
        if (data.authenticated) {
          setAuthenticated(true);
          if (data.locked) return;
          try { await loadDashboard(); }
          catch (error) { if ((error as Error).message !== "PANEL_LOCKED") flash(error instanceof Error ? error.message : "Could not load dashboard data."); }
        }
      })
      .catch(() => setConfigured(false))
      .finally(() => setBooting(false));
  }, [flash, loadDashboard]);

  useEffect(() => {
    if (!authenticated || demo || panelLocked) return;
    const timer = window.setTimeout(() => {
      loadDashboard(search, statusFilter, activitySearch, page).catch((error: Error) => {
        if (error.message !== "SESSION_EXPIRED" && error.message !== "PANEL_LOCKED") flash(error.message || "Could not refresh dashboard data.");
      });
    }, 220);
    return () => window.clearTimeout(timer);
  }, [authenticated, demo, panelLocked, search, statusFilter, activitySearch, page, loadDashboard, flash]);

  useEffect(() => {
    if (section === "freekeys" && authenticated && !demo) loadFreeKeys();
  }, [section, authenticated, demo, loadFreeKeys]);

  const activeProjects = useMemo(() => projects.filter((project) => project.enabled && !isProjectExpired(project)).length, [projects]);
  const shownKeys = useMemo(() => {
    let result = keys;
    if (selectedProjectId) result = result.filter((key) => key.project_id === selectedProjectId);
    const q = search.trim().toLowerCase();
    if (q) result = result.filter((key) => key.key_code.toLowerCase().includes(q) || (key.hwid ?? "").toLowerCase().includes(q) || (key.project_name ?? "").toLowerCase().includes(q));
    return result;
  }, [keys, search, selectedProjectId]);
  const shownLogs = useMemo(() => {
    const q = activitySearch.trim().toLowerCase();
    return logs.filter((log) => !q || `${log.key_code} ${log.hwid ?? ""} ${log.action} ${log.reason} ${log.project_name ?? ""} ${log.country_code ?? ""}`.toLowerCase().includes(q));
  }, [logs, activitySearch]);
  const topCountries = useMemo(() => {
    if (demo) return demoCountries;
    return countries;
  }, [countries, demo]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      const data = await response.json();
      if (!response.ok) {
        flash(response.status === 401 ? "The license key was rejected by KeyAuth." : response.status === 503 ? "Add the required server variables and database first." : (data.error ?? "Sign-in failed."));
        return;
      }
      setAuthenticated(true);
      setDemo(false);
      setPassword("");
      await loadDashboard();
    } catch (error) { flash(error instanceof Error ? error.message : "Secure sign-in failed."); }
    finally { setBusy(false); }
  }

  async function unlockPanel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!unlockKey || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/panel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "unlock", password: unlockKey }) });
      const data = await response.json();
      if (!response.ok) { flash(data.error ?? "Unlock failed."); return; }
      setPanelLocked(false);
      setLockReason("");
      setUnlockKey("");
      await loadDashboard();
      flash("Control panel unlocked.");
    } catch (error) { flash(error instanceof Error ? error.message : "Unlock failed."); }
    finally { setBusy(false); }
  }

  async function lockPanel() {
    if (!window.confirm("Lock the control panel remotely?")) return;
    setBusy(true);
    try {
      const response = await fetch("/api/panel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "lock", reason: "Locked by administrator" }) });
      const data = await response.json();
      if (!response.ok) { flash(data.error ?? "Lock failed."); return; }
      setPanelLocked(true);
      setLockReason("Locked by administrator");
      flash("Control panel locked.");
    } catch (error) { flash(error instanceof Error ? error.message : "Lock failed."); }
    finally { setBusy(false); }
  }

  async function signOut() {
    await fetch("/api/admin/logout", { method: "POST" }).catch(() => undefined);
    setAuthenticated(false);
    setDemo(false);
    setSection("overview");
  }

  function enterDemo() {
    setProjects(demoProjects);
    setTrashProjects([]);
    setKeys(demoKeys);
    setLogs(demoLogs);
    setDevices(demoDevices);
    setCountries(demoCountries);
    setMetrics({ total: 5, active: 3, bound: 4, expired_revoked: 1, expired: 1, revoked: 0, banned: 0 });
    setFilteredTotal(demoKeys.length);
    setPageCount(1);
    setDemo(true);
    setSection("overview");
  }

  async function copyValue(value: string) {
    try { await navigator.clipboard.writeText(value); flash("Copied to clipboard."); }
    catch { flash("Clipboard access was denied by the browser."); }
  }

  function draftFor(project: Project): ProjectDraft {
    return projectDrafts[project.id] ?? { name: project.name, enabled: project.enabled, announcement: project.announcement, latest_version: project.latest_version, update_url: project.update_url, auto_expire_days: project.auto_expire_days };
  }

  function updateDraft(project: Project, patch: Partial<ProjectDraft>) {
    const base = draftFor(project);
    setProjectDrafts((current) => ({ ...current, [project.id]: { ...base, ...patch } }));
  }

  function toggleExpanded(id: string) {
    setExpandedProjects((current) => ({ ...current, [id]: !current[id] }));
  }

  async function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (demo) return flash("Demo mode is read-only.");
    setBusy(true);
    try {
      const response = await fetch("/api/admin/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: projectName, autoExpireDays: projectExpiryDays }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Project creation failed.");
      setProjectName("");
      setProjectExpiryDays(60);
      setShowProjectForm(false);
      await loadDashboard(search, statusFilter, activitySearch, page);
      flash("Project created.");
    } catch (error) { flash(error instanceof Error ? error.message : "Project creation failed."); }
    finally { setBusy(false); }
  }

  async function saveProject(project: Project, nextEnabled?: boolean) {
    if (demo) return flash("Demo mode is read-only.");
    const draft = draftFor(project);
    setBusy(true);
    try {
      const response = await fetch("/api/admin/projects", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: project.id, name: draft.name, enabled: nextEnabled ?? draft.enabled, announcement: draft.announcement, latestVersion: draft.latest_version, updateUrl: draft.update_url, autoExpireDays: draft.auto_expire_days }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Project update failed.");
      setExpandedProjects((current) => ({ ...current, [project.id]: false }));
      await loadDashboard(search, statusFilter, activitySearch, page);
      flash(nextEnabled === undefined ? "Project settings saved." : nextEnabled ? "Project is online." : "Project disabled.");
    } catch (error) { flash(error instanceof Error ? error.message : "Project update failed."); }
    finally { setBusy(false); }
  }

  async function projectAction(project: Project, action: "delete" | "restore" | "purge") {
    if (demo) return flash("Demo mode is read-only.");
    if (!window.confirm(`Are you sure you want to ${action} this project?`)) return;
    setBusy(true);
    try {
      const response = await fetch("/api/admin/projects", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId: project.id, action }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Project action failed.");
      await loadDashboard(search, statusFilter, activitySearch, page);
      flash(data.message ?? "Project updated.");
    } catch (error) { flash(error instanceof Error ? error.message : "Project action failed."); }
    finally { setBusy(false); }
  }

  async function createKeys(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (demo) return flash("Demo mode is read-only.");
    if (!keyForm.projectId) return flash("Choose a project before creating project-bound keys.");
    setBusy(true);
    try {
      const response = await fetch("/api/admin/keys", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...keyForm, projectId: keyForm.projectId || null }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Key creation failed.");
      setShowKeyForm(false);
      setKeyForm((current) => ({ ...current, count: 1, customKey: "", note: "" }));
      await loadDashboard(search, statusFilter, activitySearch, 1);
      setPage(1);
      flash(`${data.keys?.length ?? 0} license key(s) created.`);
    } catch (error) { flash(error instanceof Error ? error.message : "Key creation failed."); }
    finally { setBusy(false); }
  }

  async function keyAction(item: License, action: string, extra: Record<string, unknown> = {}) {
    if (demo) return flash("Demo mode is read-only.");
    if (action === "reset_hwid" && !window.confirm("Clear the bound HWID?")) return;
    if (action === "delete" && !window.confirm("Permanently delete this license key?")) return;
    if (action === "toggle_status" && item.status === "active" && !window.confirm("Revoke this license key?")) return;
    setBusy(true);
    try {
      const response = await fetch("/api/admin/keys", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ keyCode: item.key_code, action, ...extra }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Key action failed.");
      await loadDashboard(search, statusFilter, activitySearch, page);
      flash(data.message ?? "License updated.");
    } catch (error) { flash(error instanceof Error ? error.message : "Key action failed."); }
    finally { setBusy(false); }
  }

  async function extendKey(item: License) {
    if (item.expires_at === null) return flash("Lifetime licenses do not need an extension.");
    const raw = window.prompt("How many days should be added?", "30");
    if (raw === null) return;
    const days = Number(raw);
    if (!Number.isInteger(days) || days < 1 || days > 36500) return flash("Enter a whole number between 1 and 36,500.");
    await keyAction(item, "extend", { days });
  }

  async function saveFreeKeySettings() {
    if (demo) return flash("Demo mode is read-only.");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/freekeys", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(freeKeySettings)
      });
      if (!res.ok) throw new Error("Failed to save settings");
      flash("Free key settings saved.");
      loadFreeKeys();
    } catch (e) { flash(e instanceof Error ? e.message : "Failed to save settings"); }
    finally { setBusy(false); }
  }

  if (booting) return <div className="boot-screen"><span className="boot-logo"><img src="/xanouar-dragon.webp" alt="" /></span><span className="boot-spinner" /><p>SECURE CONTROL PLANE INITIALIZING</p></div>;

  if (!authenticated && !demo) return <main className="auth-page">
    <header className="auth-header"><Brand /><span className="auth-status"><i />SECURE CONSOLE</span></header>
    <section className="auth-layout">
      <div className="auth-copy">
        <h1>Control the<br /><em>access layer.</em></h1>
        <p>One focused command surface for license keys, device bindings, project status, and authentication activity.</p>
      </div>
      <section className="login-card glass-panel">
        <div className="login-heading"><h2>Administrator sign in</h2><p>Enter your KeyAuth license key to unlock the control panel.</p></div>
        <form onSubmit={signIn} className="login-form">
          <label htmlFor="admin-password">KeyAuth license key</label>
          <div className="password-field"><LockKeyhole size={16} /><input id="admin-password" type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="KEYAUTH-XXXX-XXXX-XXXX-XXXX-XXXX" /><button type="button" onClick={() => setShowPassword((value) => !value)}>{showPassword ? <ShieldX size={16} /> : <ShieldCheck size={16} />}</button></div>
          <button className="primary-button login-submit" type="submit" disabled={busy}>{busy ? "Unlocking..." : "Unlock control panel"}</button>
        </form>
        <button className="demo-button" type="button" onClick={enterDemo}>Explore read-only demo</button>
      </section>
    </section>
    {toast && <div className="toast"><CircleAlert size={16} />{toast}</div>}
  </main>;

  if (panelLocked) return <main className="auth-page">
    <header className="auth-header"><Brand /><span className="auth-status"><i />SECURE CONSOLE</span></header>
    <section className="auth-layout">
      <div className="auth-copy">
        <h1>Control panel<br /><em>locked.</em></h1>
        <p>{lockReason || "The panel was locked remotely. Enter your KeyAuth license key to unlock it."}</p>
      </div>
      <section className="login-card glass-panel">
        <form onSubmit={unlockPanel} className="login-form">
          <label htmlFor="unlock-key">KeyAuth license key</label>
          <div className="password-field"><LockKeyhole size={16} /><input id="unlock-key" type="password" autoComplete="off" required value={unlockKey} onChange={(event) => setUnlockKey(event.target.value)} placeholder="KEYAUTH-XXXX-XXXX-XXXX-XXXX-XXXX" /></div>
          <button className="primary-button login-submit" type="submit" disabled={busy}>{busy ? "Unlocking..." : "Unlock panel"}</button>
        </form>
      </section>
    </section>
    {toast && <div className="toast"><CircleAlert size={16} />{toast}</div>}
  </main>;

  const activeSection = navItems.find((item) => item.id === section);
  const shownProjects = demo ? demoProjects : projects;
  const shownTrash = demo ? [] : trashProjects;
  const shownDevices = demo ? demoDevices : devices;
  const metricSource = demo ? { total: 65, active: 56, bound: 48, expired_revoked: 9, expired: 5, revoked: 4, banned: 0 } : metrics;

  return <div className={`app-shell ${demo ? "is-demo" : ""}`}>
    {showMobileNav && <button className="nav-backdrop" aria-label="Close navigation" onClick={() => setShowMobileNav(false)} />}
    <aside className={`sidebar ${showMobileNav ? "sidebar-open" : ""}`}>
      <div className="sidebar-head"><Brand compact /><button className="sidebar-close icon-button" onClick={() => setShowMobileNav(false)} aria-label="Close menu"><X size={17} /></button></div>
      <div className="side-label">WORKSPACE</div>
      <nav className="side-nav" aria-label="Main navigation">{navItems.map((item) => <button key={item.id} className={`nav-item ${section === item.id ? "nav-active" : ""}`} onClick={() => { setSection(item.id); setShowMobileNav(false); }}><span className="nav-icon">{item.icon}</span><span>{item.label}</span>{item.id === "trash" && shownTrash.length > 0 && <span className="count-chip">{shownTrash.length}</span>}</button>)}</nav>
      <div className="sidebar-spacer" />
      <div className="sidebar-user"><span className="admin-avatar"><ShieldCheck size={16} /></span><span className="admin-info"><b>{demo ? "Demo operator" : "Administrator"}</b></span><button className="icon-button logout-button" title={demo ? "Exit demo" : "Sign out"} onClick={demo ? () => setDemo(false) : signOut}>{demo ? <X size={16} /> : <LogOut size={16} />}</button></div>
    </aside>

    <main className="main-content">
      <header className="topbar"><div className="topbar-left"><button className="icon-button mobile-menu" aria-label="Open menu" onClick={() => setShowMobileNav(true)}><Menu size={19} /></button><span className="breadcrumb-brand">XANOUAR</span><ChevronRight size={14} /><b>{activeSection?.label ?? "Overview"}</b></div><div className="topbar-actions"><span className={`live-pill ${demo ? "live-demo" : ""}`}><i />{demo ? "DEMO · READ ONLY" : "CONTROL ONLINE"}</span><button className="icon-button refresh-button" title="Refresh data" onClick={() => demo ? flash("Demo data is static.") : loadDashboard(search, statusFilter, activitySearch, page).catch((error: Error) => flash(error.message))}><RefreshCw size={16} /></button><button className="icon-button notification-icon" aria-label="Activity" onClick={() => setSection("activity")}><Bell size={16} /></button></div></header>
      <div className="page-content">
        {demo && <div className="demo-banner"><Sparkles size={15} /><b>DEMO MODE · READ ONLY</b><button onClick={() => setDemo(false)}>Exit demo<X size={13} /></button></div>}
        <div className="page-heading"><div><span className="page-eyebrow"><i />{section === "overview" ? "SYSTEM OVERVIEW" : section.toUpperCase()}</span><h1>{activeSection?.label ?? "Overview"}</h1><p>{section === "overview" ? "License health, project status, and authentication signals at a glance." : section === "freekeys" ? "Configure the public key claim flow, anti-abuse limits, and monitor active tokens." : "Manage your license infrastructure."}</p></div>{section === "projects" && <button className="primary-button heading-action" onClick={() => setShowProjectForm((value) => !value)}><Plus size={16} />New project</button>}{section === "keys" && <button className="primary-button heading-action" onClick={() => setShowKeyForm((value) => !value)}><Plus size={16} />Create keys</button>}</div>

        {section === "overview" && <>
          <div className="metric-grid">
            <article className="metric-card glass-panel"><span className="metric-icon"><KeyRound size={17} /></span><small>TOTAL LICENSES</small><strong>{metricSource.total.toLocaleString("en")}</strong></article>
            <article className="metric-card glass-panel"><span className="metric-icon"><ShieldCheck size={17} /></span><small>ACTIVE LICENSES</small><strong>{metricSource.active.toLocaleString("en")}</strong></article>
            <article className="metric-card glass-panel"><span className="metric-icon"><Smartphone size={17} /></span><small>BOUND DEVICES</small><strong>{metricSource.bound.toLocaleString("en")}</strong></article>
            <article className="metric-card glass-panel"><span className="metric-icon"><Server size={17} /></span><small>ONLINE PROJECTS</small><strong>{demo ? 1 : activeProjects}</strong></article>
          </div>
        </>}

        {section === "freekeys" && (
          <div className="section-stack">
            <div className="glass-panel form-panel">
              <CardTitle icon={<Link2 size={17} />} eyebrow="CONFIGURATION" title="Gate Settings" detail="Global defaults for the free key claim flow." />
              <div className="key-form-grid" style={{ marginTop: "16px" }}>
                <label className="flex items-center gap-3 p-3 rounded-lg border border-white/10 bg-white/5 cursor-pointer hover:border-cyan-500/30 transition-colors" style={{ gridColumn: "span 2" }}>
                  <input type="checkbox" checked={freeKeySettings.enabled} onChange={e => setFreeKeySettings({...freeKeySettings, enabled: e.target.checked})} className="w-4 h-4 rounded border-gray-600 text-cyan-500 focus:ring-cyan-500/20 bg-black/40" />
                  <div>
                    <div className="text-sm font-medium text-gray-200">Enable Free Keys</div>
                    <div className="text-xs text-gray-500">Allow public users to claim keys via shortlink.</div>
                  </div>
                </label>
                <label className="flex items-center gap-3 p-3 rounded-lg border border-white/10 bg-white/5 cursor-pointer hover:border-cyan-500/30 transition-colors" style={{ gridColumn: "span 2" }}>
                  <input type="checkbox" checked={freeKeySettings.vpn_check_enabled} onChange={e => setFreeKeySettings({...freeKeySettings, vpn_check_enabled: e.target.checked})} className="w-4 h-4 rounded border-gray-600 text-cyan-500 focus:ring-cyan-500/20 bg-black/40" />
                  <div>
                    <div className="text-sm font-medium text-gray-200">VPN / Proxy Check</div>
                    <div className="text-xs text-gray-500">Requires IP_INTELLIGENCE_API_URL env var.</div>
                  </div>
                </label>
                <label className="span-two">
                  Shortlink Template
                  <input type="text" value={freeKeySettings.shortlink_template} onChange={e => setFreeKeySettings({...freeKeySettings, shortlink_template: e.target.value})} placeholder="https://api.work.ink/v2/shorten?url={destination}" className="w-full bg-black/40 border border-white/10 rounded-lg py-2 px-3 text-sm text-gray-200 focus:border-cyan-500/50 focus:outline-none font-mono" />
                </label>
                <label>Duration (hrs)<input type="number" value={freeKeySettings.key_duration_hours} onChange={e => setFreeKeySettings({...freeKeySettings, key_duration_hours: Number(e.target.value)})} /></label>
                <label>Cooldown (hrs)<input type="number" value={freeKeySettings.cooldown_hours} onChange={e => setFreeKeySettings({...freeKeySettings, cooldown_hours: Number(e.target.value)})} /></label>
                <label>Daily Cap<input type="number" value={freeKeySettings.daily_cap} onChange={e => setFreeKeySettings({...freeKeySettings, daily_cap: Number(e.target.value)})} /></label>
                <div className="form-submit-wrap" style={{ gridColumn: "span 3", display: "flex", justifyContent: "flex-end", marginTop: "8px" }}>
                  <button onClick={saveFreeKeySettings} disabled={busy} className="primary-button" style={{ minHeight: "36px", paddingHorizontal: "20px" }}>
                    {busy ? "Saving..." : "Save Settings"}
                  </button>
                </div>
              </div>
            </div>

            <div className="glass-panel table-panel">
              <div className="table-toolbar">
                <div className="table-title"><Activity size={16} /><h2>Recent Tokens</h2><span className="count-chip">Today: {freeKeyStats.today_claimed} / {freeKeyStats.daily_cap}</span></div>
              </div>
              <div className="table-scroll">
                <table>
                  <thead><tr><th>Status</th><th>Fingerprint / IP</th><th>Key</th><th>Created</th></tr></thead>
                  <tbody>
                    {freeKeyTokens.length === 0 ? (
                      <tr><td colSpan={4} className="text-center" style={{ padding: "24px", color: "var(--text-muted)" }}>No tokens generated yet.</td></tr>
                    ) : freeKeyTokens.map((t) => (
                      <tr key={t.token}>
                        <td><span className={`status-pill status-${t.status === 'claimed' ? 'active' : t.status === 'expired' ? 'expired' : 'revoked'}`}>{t.status}</span></td>
                        <td><div style={{ fontFamily: "var(--mono)", fontSize: "11px", color: "var(--text-secondary)" }}>{t.fingerprint_hash ? `${t.fingerprint_hash.slice(0, 8)}...` : 'N/A'}</div><div style={{ fontSize: "11px", color: "var(--text-muted)" }}>{t.ip}</div></td>
                        <td style={{ fontFamily: "var(--mono)", fontSize: "11px", color: "var(--accent)" }}>{t.claimed_key_code || '—'}</td>
                        <td style={{ fontSize: "11px", color: "var(--text-muted)" }}>{new Date(t.created_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {section === "projects" && <div className="section-stack">
          {showProjectForm && <section className="glass-panel form-panel"><div className="panel-heading"><CardTitle icon={<Plus size={17} />} eyebrow="PROJECT REGISTRY" title="Create a project" /><button className="icon-button" onClick={() => setShowProjectForm(false)} aria-label="Close"><X size={16} /></button></div><form className="inline-form" onSubmit={createProject}><label>Project name<input required minLength={1} maxLength={120} value={projectName} onChange={(event) => setProjectName(event.target.value)} placeholder="e.g. Nightfall Mod Menu" /></label><label>Auto-expire days<input type="number" min={0} max={36500} value={projectExpiryDays} onChange={(event) => setProjectExpiryDays(Number(event.target.value))} /></label><button className="primary-button" disabled={busy}><Plus size={15} />Create project</button></form></section>}
          {shownProjects.length ? shownProjects.map((project) => {
            const draft = draftFor(project);
            const expanded = expandedProjects[project.id] ?? false;
            const expired = isProjectExpired(project);
            return <article className={`glass-panel project-card ${!project.enabled || expired ? "project-disabled" : ""}`} key={project.id} style={{ padding: "16px" }}>
              <div className="project-card-head" style={{ display: "flex", alignItems: "center", gap: "12px" }}><span className="project-symbol" style={{ width: "36px", height: "36px", display: "grid", placeItems: "center", border: "1px solid var(--border-panel)", borderRadius: "8px", background: "rgba(255,255,255,0.05)" }}><TerminalSquare size={19} /></span><div style={{ flex: 1 }}><div style={{ display: "flex", alignItems: "center", gap: "8px" }}><h2 style={{ margin: 0, fontSize: "14px" }}>{project.name}</h2><StatusPill status={!project.enabled ? "revoked" : expired ? "expired" : "active"} /></div><p style={{ margin: "4px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>Created {dateText(project.created_at)} · {project.license_count ?? "0"} linked keys</p></div><div className="project-actions"><button className={`toggle-button ${draft.enabled ? "toggle-on" : ""}`} onClick={() => saveProject(project, !draft.enabled)} disabled={busy || demo} style={{ width: "35px", height: "20px", position: "relative", border: "1px solid var(--border-panel)", borderRadius: "999px", background: draft.enabled ? "var(--accent)" : "rgba(255,255,255,0.1)", transition: "all 0.2s" }} aria-label={draft.enabled ? "Disable" : "Enable"}><i style={{ position: "absolute", left: draft.enabled ? "15px" : "2px", top: "2px", width: "14px", height: "14px", borderRadius: "50%", background: "#fff", transition: "all 0.2s" }} /></button></div></div>
              <div className="project-key-box" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "9px", marginTop: "15px", padding: "10px 11px", border: "1px solid var(--border-panel)", borderRadius: "9px", background: "rgba(0,0,0,0.3)" }}><div><small style={{ display: "block", fontSize: "9px", color: "var(--text-muted)", marginBottom: "4px" }}>PUBLIC PROJECT KEY</small><code style={{ color: "var(--accent)", fontFamily: "var(--mono)", fontSize: "11px" }}>{project.public_key}</code></div><button className="icon-button" onClick={() => copyValue(project.public_key)} aria-label="Copy"><Copy size={15} /></button></div>
              <div className="project-card-toolbar" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 0", marginTop: "4px", borderTop: "1px solid var(--border-panel)" }}><button className="text-button" style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", fontSize: "12px", display: "flex", alignItems: "center", gap: "4px" }} onClick={() => toggleExpanded(project.id)}>{expanded ? <><X size={13} />Hide settings</> : <><ChevronDown size={13} />Show settings</>}</button><button className="icon-button danger-icon" title="Move to trash" onClick={() => void projectAction(project, "delete")} disabled={busy || demo}><Trash2 size={14} /></button></div>
              {expanded && <>
                <div className="project-edit-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginTop: "12px" }}><label style={{ fontSize: "11px", color: "var(--text-muted)" }}>Project name<input value={draft.name} maxLength={120} onChange={(event) => updateDraft(project, { name: event.target.value })} disabled={demo} style={{ width: "100%", minHeight: "36px", padding: "0 10px", border: "1px solid var(--border-panel)", borderRadius: "8px", outline: "0", background: "rgba(0,0,0,0.3)", color: "var(--text-primary)", fontSize: "12px", marginTop: "4px" }} /></label><label style={{ fontSize: "11px", color: "var(--text-muted)" }}>Latest version<input value={draft.latest_version} maxLength={50} onChange={(event) => updateDraft(project, { latest_version: event.target.value })} disabled={demo} placeholder="2.0.0" style={{ width: "100%", minHeight: "36px", padding: "0 10px", border: "1px solid var(--border-panel)", borderRadius: "8px", outline: "0", background: "rgba(0,0,0,0.3)", color: "var(--text-primary)", fontSize: "12px", marginTop: "4px" }} /></label><label className="span-two" style={{ fontSize: "11px", color: "var(--text-muted)", gridColumn: "span 2" }}>Announcement<textarea value={draft.announcement} maxLength={500} onChange={(event) => updateDraft(project, { announcement: event.target.value })} disabled={demo} rows={2} style={{ width: "100%", padding: "8px 10px", border: "1px solid var(--border-panel)", borderRadius: "8px", outline: "0", background: "rgba(0,0,0,0.3)", color: "var(--text-primary)", fontSize: "12px", marginTop: "4px", resize: "vertical" }} /></label></div>
                <div className="project-card-foot" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", marginTop: "16px", paddingTop: "12px", borderTop: "1px solid var(--border-panel)" }}><span style={{ fontSize: "11px", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "6px" }}><ShieldCheck size={13} />Status endpoint returns only project state.</span><button className="primary-button small-primary" onClick={() => saveProject(project)} disabled={busy || demo} style={{ minHeight: "32px", padding: "0 12px", fontSize: "12px" }}><Check size={14} />Save remote settings</button></div>
              </>}
            </article>;
          }) : <div className="glass-panel empty-state" style={{ padding: "32px", textAlign: "center", color: "var(--text-muted)" }}><span><TerminalSquare size={22} /></span><b>No projects registered</b></div>}
        </div>}

        {section === "keys" && <div className="section-stack">
          {showKeyForm && <section className="glass-panel form-panel"><div className="panel-heading"><CardTitle icon={<KeyRound size={17} />} eyebrow="SMART KEY GENERATOR" title="Create license keys" /><button className="icon-button" onClick={() => setShowKeyForm(false)} aria-label="Close"><X size={16} /></button></div><form className="key-form-grid" onSubmit={createKeys}><label>Project<select required value={keyForm.projectId} onChange={(event) => setKeyForm((current) => ({ ...current, projectId: event.target.value }))}><option value="">Select a project…</option>{shownProjects.map((project) => <option value={project.id} key={project.id}>{project.name}</option>)}</select></label><label>Quantity<input type="number" min={1} max={100} value={keyForm.count} onChange={(event) => setKeyForm((current) => ({ ...current, count: Number(event.target.value) }))} /></label><label>Key prefix<input maxLength={12} value={keyForm.prefix} onChange={(event) => setKeyForm((current) => ({ ...current, prefix: event.target.value.toUpperCase() }))} /></label><label>Duration in days<input type="number" min={1} max={36500} value={keyForm.days} disabled={keyForm.lifetime} onChange={(event) => setKeyForm((current) => ({ ...current, days: Number(event.target.value) }))} /></label><label className="span-two">Internal note<input maxLength={500} value={keyForm.note} onChange={(event) => setKeyForm((current) => ({ ...current, note: event.target.value }))} placeholder="Plan, batch, or customer reference" /></label><label className="lifetime-check" style={{ display: "flex", alignItems: "center", gap: "8px" }}><input type="checkbox" checked={keyForm.lifetime} onChange={(event) => setKeyForm((current) => ({ ...current, lifetime: event.target.checked }))} />Lifetime license</label><div className="form-submit-wrap" style={{ gridColumn: "span 2", display: "flex", justifyContent: "flex-end" }}><button className="primary-button" disabled={busy}><Sparkles size={15} />Generate keys</button></div></form></section>}
          <section className="glass-panel table-panel"><div className="table-toolbar"><div className="table-title"><KeyRound size={16} /><h2>License inventory</h2><span className="count-chip">{demo ? shownKeys.length : filteredTotal}</span></div><div className="table-controls"><label className="search-control"><Search size={15} /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search key, HWID, project…" /></label><label className="select-control"><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="expired">Expired</option><option value="revoked">Revoked</option><option value="banned">Banned</option></select><ChevronDown size={13} /></label></div></div>
            {shownKeys.length ? <div className="table-scroll"><table><thead><tr><th>LICENSE KEY</th><th>PROJECT</th><th>STATUS</th><th>DEVICE / HWID</th><th>EXPIRES</th><th>ACTIONS</th></tr></thead><tbody>{shownKeys.map((item) => <tr key={item.id}><td><div style={{ display: "flex", alignItems: "center", gap: "8px" }}><span style={{ width: "24px", height: "24px", display: "grid", placeItems: "center", border: "1px solid var(--border-panel)", borderRadius: "6px", background: "rgba(255,255,255,0.05)" }}><KeyRound size={14} /></span><span><code style={{ color: "var(--text-primary)", fontFamily: "var(--mono)", fontSize: "11px" }}>{item.key_code}</code><br/><small style={{ color: "var(--text-muted)", fontSize: "10px" }}>{item.note || "License"}</small></span><button className="icon-button" style={{ width: "24px", height: "24px" }} title="Copy key" onClick={() => copyValue(item.key_code)}><Copy size={13} /></button></div></td><td style={{ fontSize: "11px" }}>{item.project_name ?? "Global / legacy"}</td><td><StatusPill status={item.status} /></td><td><span style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "11px" }}><Smartphone size={13} />{item.hwid ?? "Not bound"}</span></td><td style={{ fontSize: "11px" }}>{item.expires_at ? dateText(item.expires_at) : "Lifetime"}</td><td><div style={{ display: "flex", alignItems: "center", gap: "2px" }}><button className="icon-button" title="Reset HWID" onClick={() => void keyAction(item, "reset_hwid")} disabled={busy || demo}><RefreshCw size={14} /></button><button className="icon-button" title={item.status === "active" ? "Revoke" : "Reactivate"} onClick={() => void keyAction(item, "toggle_status")} disabled={busy || demo || item.status === "banned"}><ShieldX size={14} /></button><button className="icon-button danger-icon" title="Delete" onClick={() => void keyAction(item, "delete")} disabled={busy || demo}><Trash2 size={14} /></button></div></td></tr>)}</tbody></table></div> : <div className="table-empty" style={{ padding: "32px", textAlign: "center", color: "var(--text-muted)" }}><Search size={20} /><b>No matching license keys</b></div>}
          </section>
        </div>}

        {section === "devices" && <div className="section-stack">
          <section className="glass-panel table-panel"><div className="table-toolbar"><div className="table-title"><Smartphone size={16} /><h2>Bound devices &amp; HWIDs</h2><span className="count-chip">{shownDevices.length}</span></div></div>{shownDevices.length ? <div className="table-scroll"><table><thead><tr><th>DEVICE HWID</th><th>LICENSE KEY</th><th>PROJECT</th><th>COUNTRY</th><th>LAST SEEN</th><th>STATUS</th></tr></thead><tbody>{shownDevices.map((device) => <tr key={device.id}><td><span style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "11px" }}><Smartphone size={13} /><code style={{ color: "var(--text-primary)", fontFamily: "var(--mono)" }}>{device.hwid}</code></span></td><td><code style={{ color: "var(--text-secondary)", fontFamily: "var(--mono)", fontSize: "11px" }}>{device.key_code}</code></td><td style={{ fontSize: "11px" }}>{device.project_name ?? "Global / legacy"}</td><td style={{ fontSize: "11px" }}><Globe2 size={12} style={{ verticalAlign: "middle", marginRight: "4px" }} />{device.country_code ? countryName(device.country_code) : "Unknown"}</td><td style={{ fontSize: "11px" }}>{agoText(device.last_seen_at)}</td><td><StatusPill status={device.status} /></td></tr>)}</tbody></table></div> : <div className="table-empty" style={{ padding: "32px", textAlign: "center", color: "var(--text-muted)" }}><Smartphone size={20} /><b>No bound devices yet</b></div>}</section>
        </div>}

        {section === "activity" && <section className="glass-panel table-panel"><div className="table-toolbar"><div className="table-title"><Activity size={16} /><h2>Authentication &amp; admin activity</h2><span className="count-chip">{shownLogs.length}</span></div><label className="search-control"><Search size={15} /><input value={activitySearch} onChange={(event) => setActivitySearch(event.target.value)} placeholder="Search event, key, project…" /></label></div>{shownLogs.length ? <div className="table-scroll"><table><thead><tr><th>EVENT</th><th>LICENSE / PROJECT</th><th>DEVICE</th><th>RESULT</th><th>DETAILS</th><th>TIME</th></tr></thead><tbody>{shownLogs.map((log) => <tr key={log.id}><td><span style={{ display: "flex", alignItems: "center", gap: "8px", textTransform: "capitalize", fontSize: "11px" }}><span style={{ width: "24px", height: "24px", display: "grid", placeItems: "center", borderRadius: "6px", background: log.success ? "rgba(16, 185, 129, 0.1)" : "rgba(239, 68, 68, 0.1)", color: log.success ? "var(--success)" : "var(--danger)" }}>{log.success ? <Check size={13} /> : <ShieldX size={13} />}</span>{log.action.replaceAll("_", " ")}</span></td><td><span style={{ display: "grid", gap: "4px" }}><code style={{ color: "var(--text-primary)", fontFamily: "var(--mono)", fontSize: "11px" }}>{log.key_code}</code><small style={{ color: "var(--text-muted)", fontSize: "10px" }}>{log.project_name ?? "Global / legacy"}</small></span></td><td>{log.hwid ? <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "11px" }}><Smartphone size={12} />{log.hwid}</span> : "—"}</td><td><span style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "4px 7px", border: "1px solid transparent", borderRadius: "5px", fontSize: "10px", background: log.success ? "rgba(16, 185, 129, 0.1)" : "rgba(239, 68, 68, 0.1)", color: log.success ? "var(--success)" : "var(--danger)" }}><i style={{ width: "4px", height: "4px", borderRadius: "50%", background: "currentColor" }} />{log.success ? "Success" : "Rejected"}</span></td><td style={{ fontSize: "11px", color: "var(--text-muted)" }}>{log.reason}</td><td style={{ fontSize: "11px", color: "var(--text-muted)" }}>{agoText(log.created_at)}</td></tr>)}</tbody></table></div> : <div className="table-empty" style={{ padding: "32px", textAlign: "center", color: "var(--text-muted)" }}><Activity size={20} /><b>No events found</b></div>}</section>}

        {section === "trash" && <div className="section-stack">
          {shownTrash.length ? shownTrash.map((project) => <article className="glass-panel project-card project-disabled" key={project.id} style={{ padding: "16px" }}>
            <div className="project-card-head" style={{ display: "flex", alignItems: "center", gap: "12px" }}><span className="project-symbol" style={{ width: "36px", height: "36px", display: "grid", placeItems: "center", border: "1px solid var(--border-panel)", borderRadius: "8px", background: "rgba(255,255,255,0.05)" }}><Trash2 size={19} /></span><div style={{ flex: 1 }}><div style={{ display: "flex", alignItems: "center", gap: "8px" }}><h2 style={{ margin: 0, fontSize: "14px" }}>{project.name}</h2><StatusPill status="revoked" /></div><p style={{ margin: "4px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>Deleted {agoText(project.deleted_at)} · {project.license_count ?? "0"} linked keys</p></div><div className="project-actions"><button className="icon-button" title="Restore project" onClick={() => void projectAction(project, "restore")} disabled={busy || demo}><RefreshCw size={15} /></button><button className="icon-button danger-icon" title="Purge permanently" onClick={() => void projectAction(project, "purge")} disabled={busy || demo}><Trash2 size={15} /></button></div></div>
          </article>) : <div className="glass-panel empty-state" style={{ padding: "32px", textAlign: "center", color: "var(--text-muted)" }}><span><Trash2 size={22} /></span><b>Trash is empty</b></div>}
        </div>}

        {section === "setup" && <div className="section-stack">
          <section className="glass-panel setup-section" style={{ padding: "20px" }}><CardTitle icon={<LockKeyhole size={17} />} eyebrow="VERCEL SETTINGS" title="Environment variables" /><div className="env-grid" style={{ overflow: "hidden", border: "1px solid var(--border-panel)", borderRadius: "9px", marginTop: "16px" }}><div className="env-row" style={{ display: "grid", gridTemplateColumns: "minmax(150px, 0.78fr) minmax(0, 1.5fr)", gap: "14px", alignItems: "center", minHeight: "42px", padding: "9px 11px", borderTop: "1px solid var(--border-panel)", color: "var(--text-secondary)", fontSize: "11px" }}><code style={{ color: "var(--accent)", fontFamily: "var(--mono)", fontSize: "11px" }}>DATABASE_URL</code><span>PostgreSQL connection URI. Use Supabase Transaction pooler (port 6543).</span></div><div className="env-row" style={{ display: "grid", gridTemplateColumns: "minmax(150px, 0.78fr) minmax(0, 1.5fr)", gap: "14px", alignItems: "center", minHeight: "42px", padding: "9px 11px", borderTop: "1px solid var(--border-panel)", color: "var(--text-secondary)", fontSize: "11px" }}><code style={{ color: "var(--accent)", fontFamily: "var(--mono)", fontSize: "11px" }}>ADMIN_SESSION_SECRET</code><span>HMAC-SHA256 signing secret. Generate with openssl rand -hex 32.</span></div></div></section>
        </div>}
      </div>
      <footer className="app-footer" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", marginTop: "24px", padding: "16px 0", borderTop: "1px solid var(--border-panel)", color: "var(--text-muted)", fontSize: "11px" }}><span>© {new Date().getFullYear()} XANOUAR KEYAUTH SQL</span><a href="https://t.me/XANOUAR" target="_blank" rel="noreferrer" style={{ display: "flex", alignItems: "center", gap: "5px", color: "var(--text-secondary)", textDecoration: "none" }}>Telegram <ExternalLink size={12} /></a></footer>
    </main>
    {toast && <div className="toast"><CircleAlert size={15} />{toast}</div>}
  </div>;
}
