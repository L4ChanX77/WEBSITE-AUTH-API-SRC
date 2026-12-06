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
type FreeKeySettings = {
  enabled: boolean; shortlink_template: string; key_duration_hours: number;
  cooldown_hours: number; daily_cap: number; vpn_check_enabled: boolean;
};
type FreeKeyToken = {
  token: string; status: string; fingerprint_hash: string | null; ip: string | null;
  created_at: string; expires_at: string; claimed_key_code: string | null;
};

const demoProjects: Project[] = [
  { id: "demo-1", name: "NIGHTFALL MOD MENU", public_key: "XKS_DEMO_PUBLIC_KEY_NOT_LIVE", enabled: true, announcement: "Nightfall v2.4 is online.", latest_version: "2.4.1", update_url: "https://anwarmods.dynv6.net", auto_expire_days: 60, expires_at: new Date(Date.now() + 42 * 86400000).toISOString(), deleted_at: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), license_count: "42" },
  { id: "demo-2", name: "OBSIDIAN CLIENT", public_key: "XKS_DEMO_PUBLIC_KEY_SAMPLE", enabled: false, announcement: "Maintenance window in progress.", latest_version: "1.8.0", update_url: "", auto_expire_days: 60, expires_at: new Date(Date.now() - 3 * 86400000).toISOString(), deleted_at: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), license_count: "18" },
];
const demoKeys: License[] = [
  { id: "d1", key_code: "XKS-NF-7DK4-92WX", hwid: "SM-A546E · 8b72…ca19", status: "active", expires_at: new Date(Date.now() + 19 * 86400000).toISOString(), note: "Nightfall · 30 days", last_seen_at: new Date(Date.now() - 3 * 60000).toISOString(), created_at: new Date(Date.now() - 12 * 86400000).toISOString(), project_id: "demo-1", project_name: "NIGHTFALL MOD MENU", last_ip: "103.22.41.18" },
  { id: "d2", key_code: "XKS-NF-4MK9-2FQX", hwid: "Pixel 8 · a1c4…04ee", status: "active", expires_at: new Date(Date.now() + 8 * 86400000).toISOString(), note: "Nightfall · 30 days", last_seen_at: new Date(Date.now() - 22 * 60000).toISOString(), created_at: new Date(Date.now() - 21 * 86400000).toISOString(), project_id: "demo-1", project_name: "NIGHTFALL MOD MENU", last_ip: "185.61.31.7" },
  { id: "d3", key_code: "XKS-OB-LIFE-A7WR", hwid: "SM-S928B · 63af…cc70", status: "active", expires_at: null, note: "Obsidian · lifetime", last_seen_at: new Date(Date.now() - 4 * 3600000).toISOString(), created_at: new Date(Date.now() - 91 * 86400000).toISOString(), project_id: "demo-2", project_name: "OBSIDIAN CLIENT", last_ip: "92.16.77.54" },
  { id: "d4", key_code: "XKS-NF-START-3Q7W", hwid: null, status: "active", expires_at: new Date(Date.now() + 29 * 86400000).toISOString(), note: "Nightfall · starter", last_seen_at: null, created_at: new Date(Date.now() - 3600000).toISOString(), project_id: "demo-1", project_name: "NIGHTFALL MOD MENU", last_ip: null },
  { id: "d5", key_code: "XKS-NF-9FXK-7J2P", hwid: "SM-A346E · 91d2…6ef0", status: "expired", expires_at: new Date(Date.now() - 4 * 86400000).toISOString(), note: "Nightfall · 30 days", last_seen_at: new Date(Date.now() - 7 * 86400000).toISOString(), created_at: new Date(Date.now() - 35 * 86400000).toISOString(), project_id: "demo-1", project_name: "NIGHTFALL MOD MENU", last_ip: "37.120.14.5" },
];
const demoLogs: AuditLog[] = [
  { id: "1", key_code: "XKS-NF-7DK4-92WX", hwid: "SM-A546E · 8b72…ca19", action: "verify", success: true, reason: "License verified", ip_address: "103.22.41.18", country_code: "MA", project_name: "NIGHTFALL MOD MENU", created_at: new Date(Date.now() - 3 * 60000).toISOString() },
  { id: "2", key_code: "XKS-NF-START-3Q7W", hwid: "SM-A556E · c23a…914f", action: "bind_hwid", success: true, reason: "HWID bound to license", ip_address: "103.22.41.18", country_code: "MA", project_name: "NIGHTFALL MOD MENU", created_at: new Date(Date.now() - 18 * 60000).toISOString() },
  { id: "3", key_code: "XKS-NF-9FXK-7J2P", hwid: "SM-A346E · 91d2…6ef0", action: "reject_expired", success: false, reason: "License expired", ip_address: "185.61.31.7", country_code: "FR", project_name: "NIGHTFALL MOD MENU", created_at: new Date(Date.now() - 48 * 60000).toISOString() },
  { id: "4", key_code: "XKS-OB-LIFE-A7WR", hwid: "SM-S928B · 63af…cc70", action: "verify", success: true, reason: "License verified", ip_address: "92.16.77.54", country_code: "GB", project_name: "OBSIDIAN CLIENT", created_at: new Date(Date.now() - 4 * 3600000).toISOString() },
];
const demoDevices: Device[] = demoKeys.filter((key) => key.hwid).map((key, index) => ({
  id: key.id, key_code: key.key_code, hwid: key.hwid!, status: key.status, project_name: key.project_name ?? null,
  last_ip: key.last_ip ?? null, last_seen_at: key.last_seen_at, country_code: ["MA", "FR", "GB", "MA"][index] ?? null,
}));
const demoCountries: Country[] = [
  { country_code: "MA", requests: "184", keys_seen: "26" },
  { country_code: "FR", requests: "112", keys_seen: "18" },
  { country_code: "GB", requests: "74", keys_seen: "12" },
  { country_code: "US", requests: "51", keys_seen: "9" },
  { country_code: "DE", requests: "36", keys_seen: "7" },
];
const demoFreeKeyTokens: FreeKeyToken[] = [
  { token: "tk_demo_1", status: "claimed", fingerprint_hash: "a3f9c1b2e7d40f81", ip: "103.22.41.18", created_at: new Date(Date.now() - 12 * 60000).toISOString(), expires_at: new Date(Date.now() + 12 * 60000).toISOString(), claimed_key_code: "XKS-FREE-9D2A7C" },
  { token: "tk_demo_2", status: "pending", fingerprint_hash: "7b21f0a9c3e5d846", ip: "185.61.31.7", created_at: new Date(Date.now() - 3 * 60000).toISOString(), expires_at: new Date(Date.now() + 9 * 60000).toISOString(), claimed_key_code: null },
  { token: "tk_demo_3", status: "expired", fingerprint_hash: "a3f9c1b2e7d40f81", ip: "103.22.41.18", created_at: new Date(Date.now() - 22 * 3600000).toISOString(), expires_at: new Date(Date.now() - 21 * 3600000).toISOString(), claimed_key_code: null },
];
const emptyMetrics: Metrics = { total: 0, active: 0, bound: 0, expired_revoked: 0, expired: 0, revoked: 0, banned: 0 };
const defaultFreeKeySettings: FreeKeySettings = { enabled: false, shortlink_template: "", key_duration_hours: 24, cooldown_hours: 24, daily_cap: 100, vpn_check_enabled: false };
const navItems: { id: Section; label: string; icon: ReactNode }[] = [
  { id: "overview", label: "Overview", icon: <LayoutDashboard size={17} /> },
  { id: "projects", label: "Projects", icon: <TerminalSquare size={17} /> },
  { id: "keys", label: "License Keys", icon: <KeyRound size={17} /> },
  { id: "devices", label: "Devices & HWIDs", icon: <Smartphone size={17} /> },
  { id: "activity", label: "Activity", icon: <Activity size={17} /> },
  { id: "freekeys", label: "Free Keys", icon: <Link2 size={17} /> },
  { id: "trash", label: "Trash", icon: <Trash2 size={17} /> },
  { id: "setup", label: "Setup & Security", icon: <FileCode2 size={17} /> },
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
  return (
    <div className="card-title-row">
      <span className="card-title-icon">{icon}</span>
      <div>
        <small>{eyebrow ?? "CONTROL SURFACE"}</small>
        <h2>{title}</h2>
        {detail && <p>{detail}</p>}
      </div>
    </div>
  );
}
function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand-lockup ${compact ? "brand-compact" : ""}`}>
      <span className="brand-image"><img src="/xanouar-dragon.webp" alt="XANOUAR dragon emblem" /></span>
      <span className="brand-type"><b>XANOUAR <em>KEYAUTH</em></b><small>SQL LICENSE CONTROL</small></span>
    </div>
  );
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
  const [freeKeySettings, setFreeKeySettings] = useState<FreeKeySettings>(defaultFreeKeySettings);
  const [freeKeyTokens, setFreeKeyTokens] = useState<FreeKeyToken[]>([]);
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
    if (responses.some((response) => response.status === 401)) {
      setAuthenticated(false);
      throw new Error("SESSION_EXPIRED");
    }
    if (responses.some((response) => response.status === 423)) {
      setPanelLocked(true);
      throw new Error("PANEL_LOCKED");
    }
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
    setMetrics({
      total: Number(raw.total ?? 0),
      active: Number(raw.active ?? 0),
      bound: Number(raw.bound ?? 0),
      expired_revoked: Number(raw.expired_revoked ?? 0),
      expired: Number(raw.expired ?? 0),
      revoked: Number(raw.revoked ?? 0),
      banned: Number(raw.banned ?? 0),
    });
    setPageCount(Number(keyData.pagination?.pageCount ?? 1));
    setFilteredTotal(Number(keyData.pagination?.total ?? 0));
  }, []);

  const loadFreeKeys = useCallback(async () => {
    if (demo) return;
    try {
      const res = await fetch("/api/admin/freekeys", { cache: "no-store" });
      if (!res.ok) throw new Error("Could not load free key data.");
      const data = await res.json();
      setFreeKeySettings({ ...defaultFreeKeySettings, ...data.settings });
      setFreeKeyTokens(data.tokens ?? []);
      setFreeKeyStats(data.stats ?? { today_claimed: 0, daily_cap: 100 });
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not load free key data.");
    }
  }, [demo, flash]);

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
    if (section === "freekeys" && authenticated && !demo && !panelLocked) loadFreeKeys();
  }, [section, authenticated, demo, panelLocked, loadFreeKeys]);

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
  const topCountries = useMemo(() => (demo ? demoCountries : countries), [countries, demo]);
  const shownFreeKeyTokens = useMemo(() => (demo ? demoFreeKeyTokens : freeKeyTokens), [demo, freeKeyTokens]);
  const freeKeyCapPct = useMemo(() => {
    const cap = Math.max(1, Number(freeKeyStats.daily_cap) || 1);
    return Math.min(100, Math.round((Number(freeKeyStats.today_claimed) / cap) * 100));
  }, [freeKeyStats]);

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
    if (!window.confirm("Lock the control panel remotely? All admin access will require the KeyAuth license key to unlock.")) return;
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
    setFreeKeySettings({ ...defaultFreeKeySettings, enabled: true, shortlink_template: "https://work.ink/?dest={destination}", key_duration_hours: 24, cooldown_hours: 24, daily_cap: 100 });
    setFreeKeyStats({ today_claimed: 12, daily_cap: 100 });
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
      flash("Project created. Copy its public project key into your client configuration.");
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
        body: JSON.stringify({
          projectId: project.id,
          name: draft.name,
          enabled: nextEnabled ?? draft.enabled,
          announcement: draft.announcement,
          latestVersion: draft.latest_version,
          updateUrl: draft.update_url,
          autoExpireDays: draft.auto_expire_days,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Project update failed.");
      setExpandedProjects((current) => ({ ...current, [project.id]: false }));
      await loadDashboard(search, statusFilter, activitySearch, page);
      flash(nextEnabled === undefined ? "Project settings saved." : nextEnabled ? "Project is online." : "Project disabled for client verification.");
    } catch (error) { flash(error instanceof Error ? error.message : "Project update failed."); }
    finally { setBusy(false); }
  }

  async function projectAction(project: Project, action: "delete" | "restore" | "purge") {
    if (demo) return flash("Demo mode is read-only.");
    const message = action === "delete" ? "Move this project to trash? Clients using its keys will stop verifying." : action === "restore" ? "Restore this project from trash?" : "Permanently delete this project and all its keys? This cannot be undone.";
    if (!window.confirm(message)) return;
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
    if (action === "reset_hwid" && !window.confirm("Clear the bound HWID? The license can be activated on another device.")) return;
    if (action === "delete" && !window.confirm("Permanently delete this license key? This cannot be undone.")) return;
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
      const response = await fetch("/api/admin/freekeys", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(freeKeySettings) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not save free key settings.");
      flash("Free key settings saved.");
      await loadFreeKeys();
    } catch (error) { flash(error instanceof Error ? error.message : "Could not save free key settings."); }
    finally { setBusy(false); }
  }

  if (booting) {
    return (
      <div className="boot-screen">
        <span className="boot-logo"><img src="/xanouar-dragon.webp" alt="" /></span>
        <span className="boot-spinner" />
        <p>SECURE CONTROL PLANE INITIALIZING</p>
      </div>
    );
  }

  if (!authenticated && !demo) {
    return (
      <main className="auth-page">
        <div className="auth-grain" aria-hidden="true" />
        <div className="auth-orbit auth-orbit-a" />
        <div className="auth-orbit auth-orbit-b" />
        <header className="auth-header"><Brand /><span className="auth-status"><i />SECURE CONSOLE</span></header>
        <section className="auth-layout">
          <div className="auth-copy">
            <div className="eyebrow"><span className="eyebrow-lamp" />LICENSES / DEVICES / PROJECT CONTROL</div>
            <h1>Control the<br /><em>access layer.</em></h1>
            <p>One focused command surface for license keys, device bindings, project status, and authentication activity.</p>
            <div className="auth-signals">
              <span><ShieldCheck size={15} />KeyAuth admin session</span>
              <span><Database size={15} />PostgreSQL-backed</span>
              <span><Zap size={15} />Vercel-ready</span>
            </div>
            <div className="auth-visual" aria-hidden="true">
              <div className="visual-ring ring-one" />
              <div className="visual-ring ring-two" />
              <span className="visual-core"><img src="/xanouar-dragon.webp" alt="" /></span>
              <span className="visual-chip chip-a"><LockKeyhole size={13} /> CONTROL</span>
              <span className="visual-chip chip-b"><Activity size={13} /> LIVE SIGNAL</span>
            </div>
          </div>
          <section className="login-card glass-panel">
            <div className="login-badge"><LockKeyhole size={18} /></div>
            <div className="login-heading"><span className="eyebrow">OWNER ACCESS / 01</span><h2>Administrator sign in</h2><p>Enter your KeyAuth license key to unlock the control panel. No username or public registration.</p></div>
            <form onSubmit={signIn} className="login-form">
              <label htmlFor="admin-password">KeyAuth license key</label>
              <div className="password-field">
                <LockKeyhole size={16} />
                <input id="admin-password" type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="KEYAUTH-XXXX-XXXX-XXXX-XXXX-XXXX" />
                <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((value) => !value)}>{showPassword ? <ShieldX size={16} /> : <ShieldCheck size={16} />}</button>
              </div>
              <button className="primary-button login-submit" type="submit" disabled={busy}>{busy ? <span className="button-spinner" /> : <><span>Unlock control panel</span><ArrowDownRight size={17} /></>}</button>
            </form>
            {!configured && <div className="setup-alert"><CircleAlert size={15} /><span>Live sign-in is not configured. Add KEYAUTH_NAME, KEYAUTH_OWNERID, ADMIN_SESSION_SECRET, and DATABASE_URL in Vercel.</span></div>}
            <div className="or-separator"><span /> OR <span /></div>
            <button className="demo-button" type="button" onClick={enterDemo}><Sparkles size={15} />Explore read-only demo<ChevronRight size={15} /></button>
            <p className="demo-caption">Sample records only — actions are disabled and no data is saved.</p>
            <div className="login-links">
              <a href="https://t.me/XANOUAR" target="_blank" rel="noreferrer"><ExternalLink size={13} />Telegram · @XANOUAR</a>
              <a href="https://anwarmods.dynv6.net" target="_blank" rel="noreferrer"><Link2 size={13} />anwarmods.dynv6.net</a>
            </div>
          </section>
        </section>
        <footer className="auth-footer"><span>© {new Date().getFullYear()} XANOUAR KEYAUTH SQL</span><span><i /> CREDENTIALS STAY SERVER-SIDE</span></footer>
        {toast && <div className="toast"><CircleAlert size={16} />{toast}</div>}
      </main>
    );
  }

  if (panelLocked) {
    return (
      <main className="auth-page">
        <div className="auth-grain" aria-hidden="true" />
        <div className="auth-orbit auth-orbit-a" />
        <div className="auth-orbit auth-orbit-b" />
        <header className="auth-header"><Brand /><span className="auth-status"><i />SECURE CONSOLE</span></header>
        <section className="auth-layout">
          <div className="auth-copy">
            <div className="eyebrow"><span className="eyebrow-lamp" />REMOTE LOCK ENGAGED</div>
            <h1>Control panel<br /><em>locked.</em></h1>
            <p>{lockReason || "The panel was locked remotely. Enter your KeyAuth license key to unlock it."}</p>
            <div className="auth-signals">
              <span><ShieldCheck size={15} />Server-side admin session</span>
              <span><Database size={15} />PostgreSQL-backed</span>
              <span><Zap size={15} />Vercel-ready</span>
            </div>
            <div className="auth-visual" aria-hidden="true">
              <div className="visual-ring ring-one" />
              <div className="visual-ring ring-two" />
              <span className="visual-core"><img src="/xanouar-dragon.webp" alt="" /></span>
              <span className="visual-chip chip-a"><LockKeyhole size={13} /> LOCKED</span>
            </div>
          </div>
          <section className="login-card glass-panel">
            <div className="login-badge"><LockKeyhole size={18} /></div>
            <div className="login-heading"><span className="eyebrow">OWNER ACCESS / 01</span><h2>Unlock control panel</h2><p>Verification runs against KeyAuth API 1.3 before the panel is released.</p></div>
            <form onSubmit={unlockPanel} className="login-form">
              <label htmlFor="unlock-key">KeyAuth license key</label>
              <div className="password-field"><LockKeyhole size={16} /><input id="unlock-key" type="password" autoComplete="off" required value={unlockKey} onChange={(event) => setUnlockKey(event.target.value)} placeholder="KEYAUTH-XXXX-XXXX-XXXX-XXXX-XXXX" /></div>
              <button className="primary-button login-submit" type="submit" disabled={busy}>{busy ? <span className="button-spinner" /> : <><span>Unlock panel</span><ArrowDownRight size={17} /></>}</button>
            </form>
          </section>
        </section>
        <footer className="auth-footer"><span>© {new Date().getFullYear()} XANOUAR KEYAUTH SQL</span><span><i /> CREDENTIALS STAY SERVER-SIDE</span></footer>
        {toast && <div className="toast"><CircleAlert size={16} />{toast}</div>}
      </main>
    );
  }

  const activeSection = navItems.find((item) => item.id === section);
  const shownProjects = demo ? demoProjects : projects;
  const shownTrash = demo ? [] : trashProjects;
  const shownDevices = demo ? demoDevices : devices;
  const metricSource = demo ? { total: 65, active: 56, bound: 48, expired_revoked: 9, expired: 5, revoked: 4, banned: 0 } : metrics;

  return (
    <div className={`app-shell ${demo ? "is-demo" : ""}`}>
      {showMobileNav && <button className="nav-backdrop" aria-label="Close navigation" onClick={() => setShowMobileNav(false)} />}
      <aside className={`sidebar ${showMobileNav ? "sidebar-open" : ""}`}>
        <div className="sidebar-head">
          <Brand compact />
          <button className="sidebar-close icon-button" onClick={() => setShowMobileNav(false)} aria-label="Close menu"><X size={17} /></button>
        </div>
        <div className="side-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {navItems.map((item) => (
            <button key={item.id} className={`nav-item ${section === item.id ? "nav-active" : ""}`} onClick={() => { setSection(item.id); setShowMobileNav(false); }}>
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
              {item.id === "trash" && shownTrash.length > 0 && <span className="count-chip">{shownTrash.length}</span>}
              {section === item.id && <i className="nav-current" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="database-card">
          <div>
            <span className={`connection-dot ${demo ? "dot-demo" : ""}`} />
            <b>{demo ? "DEMO DATA" : "POSTGRESQL"}</b>
            <span className="db-chevron"><ChevronDown size={13} /></span>
          </div>
          <small>{demo ? "Read-only sample workspace" : "Authenticated database session"}</small>
          <span className="db-meter"><i style={{ width: demo ? "32%" : "72%" }} /></span>
        </div>
        <div className="sidebar-user">
          <span className="admin-avatar"><ShieldCheck size={16} /></span>
          <span className="admin-info"><b>{demo ? "Demo operator" : "Administrator"}</b><small>{demo ? "SAMPLE MODE" : "OWNER ACCESS"}</small></span>
          <button className="icon-button logout-button" title={demo ? "Exit demo" : "Sign out"} onClick={demo ? () => setDemo(false) : signOut}>{demo ? <X size={16} /> : <LogOut size={16} />}</button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu" aria-label="Open menu" onClick={() => setShowMobileNav(true)}><Menu size={19} /></button>
            <span className="breadcrumb-brand">XANOUAR</span>
            <ChevronRight size={14} />
            <b>{activeSection?.label ?? "Overview"}</b>
          </div>
          <div className="topbar-actions">
            <span className={`live-pill ${demo ? "live-demo" : ""}`}><i />{demo ? "DEMO · READ ONLY" : "CONTROL ONLINE"}</span>
            <span className="top-separator" />
            <button className="icon-button" title="Lock panel remotely" onClick={() => void lockPanel()} disabled={demo || busy}><LockKeyhole size={16} /></button>
            <button className="icon-button refresh-button" title="Refresh data" onClick={() => demo ? flash("Demo data is static.") : loadDashboard(search, statusFilter, activitySearch, page).catch((error: Error) => flash(error.message))}><RefreshCw size={16} /></button>
            <button className="icon-button notification-icon" aria-label="Activity" onClick={() => setSection("activity")}><Bell size={16} /><i /></button>
          </div>
        </header>

        <div className="page-content">
          {demo && (
            <div className="demo-banner">
              <Sparkles size={15} />
              <b>DEMO MODE · READ ONLY</b>
              <span>All records are fictional examples. Database changes are disabled.</span>
              <button onClick={() => setDemo(false)}>Exit demo<X size={13} /></button>
            </div>
          )}
          <div className="page-heading">
            <div>
              <span className="page-eyebrow"><i />{section === "overview" ? "SYSTEM OVERVIEW" : section.toUpperCase()}</span>
              <h1>{activeSection?.label ?? "Overview"}</h1>
              <p>{section === "overview" ? "License health, project status, and authentication signals at a glance." : section === "projects" ? "Create projects and publish a safe status message or update pointer." : section === "keys" ? "Generate and manage project-scoped license keys and device bindings." : section === "devices" ? "Inspect bound HWIDs, latest activity, and approximate country signals." : section === "activity" ? "Review license verification outcomes and administrator events." : section === "freekeys" ? "Run the public shortlink gate, tune anti-abuse limits, and watch live claim tokens." : section === "trash" ? "Restore deleted projects or purge them permanently." : "Connect PostgreSQL, configure Vercel secrets, and integrate a client."}</p>
            </div>
            {section === "projects" && <button className="primary-button heading-action" onClick={() => setShowProjectForm((value) => !value)}><Plus size={16} />New project</button>}
            {section === "keys" && <button className="primary-button heading-action" onClick={() => setShowKeyForm((value) => !value)}><Plus size={16} />Create keys</button>}
          </div>

          {section === "overview" && (
            <>
              <div className="metric-grid">
                <article className="metric-card glass-panel"><span className="metric-icon metric-red"><KeyRound size={17} /></span><small>TOTAL LICENSES</small><strong>{metricSource.total.toLocaleString("en")}</strong><span className="metric-foot"><ArrowUpRight size={12} />All projects combined</span><i className="metric-orb" /></article>
                <article className="metric-card glass-panel"><span className="metric-icon metric-green"><ShieldCheck size={17} /></span><small>ACTIVE LICENSES</small><strong>{metricSource.active.toLocaleString("en")}</strong><span className="metric-foot"><span className="status-dot-small" />Currently valid</span><i className="metric-orb" /></article>
                <article className="metric-card glass-panel"><span className="metric-icon metric-blue"><Smartphone size={17} /></span><small>BOUND DEVICES</small><strong>{metricSource.bound.toLocaleString("en")}</strong><span className="metric-foot"><Link2 size={12} />HWID-bound keys</span><i className="metric-orb" /></article>
                <article className="metric-card glass-panel"><span className="metric-icon metric-amber"><Server size={17} /></span><small>ONLINE PROJECTS</small><strong>{demo ? 1 : activeProjects}</strong><span className="metric-foot">of {shownProjects.length} registered</span><i className="metric-orb" /></article>
              </div>
              <div className="overview-grid">
                <section className="glass-panel country-panel">
                  <div className="panel-heading">
                    <CardTitle icon={<Globe2 size={17} />} eyebrow="GLOBAL SIGNAL" title="Top countries" detail="Verification requests · last 30 days" />
                    <span className="live-tag"><i />LIVE</span>
                  </div>
                  {topCountries.length ? (
                    <div className="country-list">
                      {topCountries.slice(0, 6).map((country, index) => {
                        const max = Math.max(1, ...topCountries.map((entry) => Number(entry.requests)));
                        const width = Math.max(5, (Number(country.requests) / max) * 100);
                        return (
                          <div className="country-row" key={country.country_code}>
                            <span className="country-rank">{String(index + 1).padStart(2, "0")}</span>
                            <span className="country-name"><b>{countryName(country.country_code)}</b><small>{country.keys_seen} license keys seen</small></span>
                            <span className="country-track"><i style={{ width: `${width}%`, animationDelay: `${index * 75}ms` }} /></span>
                            <span className="country-count">{Number(country.requests).toLocaleString("en")}</span>
                          </div>
                        );
                      })}
                    </div>
                  ) : <div className="empty-inline"><Globe2 size={20} />Country signals appear after clients verify through Vercel.</div>}
                  <p className="data-note"><CircleAlert size={12} />Approximate country signal from Vercel request headers; not precise user location.</p>
                </section>
                <section className="glass-panel project-health">
                  <div className="panel-heading">
                    <CardTitle icon={<TerminalSquare size={17} />} eyebrow="REMOTE PROJECTS" title="Project health" detail="Client availability and release metadata" />
                    <button className="text-button" onClick={() => setSection("projects")}>Manage<ChevronRight size={13} /></button>
                  </div>
                  <div className="project-health-list">
                    {shownProjects.slice(0, 4).map((project) => (
                      <div className="health-row" key={project.id}>
                        <span className={`health-logo ${project.enabled && !isProjectExpired(project) ? "health-on" : "health-off"}`}><TerminalSquare size={15} /></span>
                        <span className="health-name"><b>{project.name}</b><small>v{project.latest_version} · {expiryText(project.expires_at)}</small></span>
                        <StatusPill status={!project.enabled ? "revoked" : isProjectExpired(project) ? "expired" : "active"} />
                      </div>
                    ))}
                  </div>
                  <button className="add-project-link" onClick={() => { setSection("projects"); setShowProjectForm(true); }}><Plus size={14} />Create a project</button>
                </section>
              </div>
              <section className="glass-panel recent-panel">
                <div className="panel-heading">
                  <CardTitle icon={<Activity size={17} />} eyebrow="AUDIT TRAIL" title="Recent activity" detail="Latest client verifications and key events" />
                  <button className="text-button" onClick={() => setSection("activity")}>View activity<ChevronRight size={13} /></button>
                </div>
                <div className="recent-list">
                  {logs.slice(0, 5).map((log) => (
                    <div className="recent-row" key={log.id}>
                      <span className={`event-icon ${log.success ? "event-success" : "event-failed"}`}>{log.action.includes("bind") ? <Smartphone size={14} /> : log.success ? <ShieldCheck size={14} /> : <ShieldX size={14} />}</span>
                      <span className="recent-copy"><b>{log.action.replaceAll("_", " ")}</b><small><code>{log.key_code}</code>{log.project_name ? ` · ${log.project_name}` : ""}</small></span>
                      <span className="recent-country">{log.country_code ? <><Globe2 size={12} />{log.country_code}</> : "—"}</span>
                      <time>{agoText(log.created_at)}</time>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {section === "projects" && (
            <div className="section-stack">
              {showProjectForm && (
                <section className="glass-panel form-panel">
                  <div className="panel-heading">
                    <CardTitle icon={<Plus size={17} />} eyebrow="PROJECT REGISTRY" title="Create a project" detail="A unique public project identifier will be generated." />
                    <button className="icon-button" onClick={() => setShowProjectForm(false)} aria-label="Close project form"><X size={16} /></button>
                  </div>
                  <form className="inline-form" onSubmit={createProject}>
                    <label>Project name<input required minLength={1} maxLength={120} value={projectName} onChange={(event) => setProjectName(event.target.value)} placeholder="e.g. Nightfall Mod Menu" /></label>
                    <label>Auto-expire days<input type="number" min={0} max={36500} value={projectExpiryDays} onChange={(event) => setProjectExpiryDays(Number(event.target.value))} /></label>
                    <button className="primary-button" disabled={busy}><Plus size={15} />Create project</button>
                  </form>
                  <p className="form-footnote">Project IDs are public identifiers, not passwords. Auto-expire counts days from creation; 0 disables expiry.</p>
                </section>
              )}
              {shownProjects.length ? shownProjects.map((project) => {
                const draft = draftFor(project);
                const expanded = expandedProjects[project.id] ?? false;
                const expired = isProjectExpired(project);
                return (
                  <article className={`glass-panel project-card ${!project.enabled || expired ? "project-disabled" : ""}`} key={project.id}>
                    <div className="project-card-head">
                      <span className="project-symbol"><TerminalSquare size={19} /></span>
                      <div className="project-heading-copy">
                        <div>
                          <h2>{project.name}</h2>
                          <StatusPill status={!project.enabled ? "revoked" : expired ? "expired" : "active"} />
                          <span className="expiry-chip"><Clock3 size={12} />{expiryText(project.expires_at)}</span>
                        </div>
                        <p>Created {dateText(project.created_at)} · {project.license_count ?? "0"} linked keys</p>
                      </div>
                      <div className="project-actions">
                        <button className={`toggle-button ${draft.enabled ? "toggle-on" : ""}`} onClick={() => saveProject(project, !draft.enabled)} disabled={busy || demo} aria-label={draft.enabled ? "Disable project" : "Enable project"}><i /></button>
                        <span>{draft.enabled ? "ONLINE" : "PAUSED"}</span>
                      </div>
                    </div>
                    <div className="project-key-box">
                      <div><small>PUBLIC PROJECT KEY · CLIENT-SIDE IDENTIFIER</small><code>{project.public_key}</code></div>
                      <button className="icon-button" onClick={() => copyValue(project.public_key)} aria-label="Copy project key"><Copy size={15} /></button>
                    </div>
                    <div className="project-card-toolbar">
                      <button className="text-button" onClick={() => toggleExpanded(project.id)}>{expanded ? <><X size={13} />Hide settings</> : <><ChevronDown size={13} />Show settings</>}</button>
                      <button className="icon-button danger-icon" title="Move to trash" onClick={() => void projectAction(project, "delete")} disabled={busy || demo}><Trash2 size={14} /></button>
                    </div>
                    {expanded && (
                      <>
                        <div className="project-edit-grid">
                          <label>Project name<input value={draft.name} maxLength={120} onChange={(event) => updateDraft(project, { name: event.target.value })} disabled={demo} /></label>
                          <label>Latest version<input value={draft.latest_version} maxLength={50} onChange={(event) => updateDraft(project, { latest_version: event.target.value })} disabled={demo} placeholder="2.0.0" /></label>
                          <label>Auto-expire days<input type="number" min={0} max={36500} value={draft.auto_expire_days} onChange={(event) => updateDraft(project, { auto_expire_days: Number(event.target.value) })} disabled={demo} /></label>
                          <label className="span-two">Announcement / client message<textarea value={draft.announcement} maxLength={500} onChange={(event) => updateDraft(project, { announcement: event.target.value })} disabled={demo} rows={2} placeholder="Message shown by your client on next status check" /></label>
                          <label className="span-two">Optional update URL (HTTPS)<input type="url" value={draft.update_url} onChange={(event) => updateDraft(project, { update_url: event.target.value })} disabled={demo} placeholder="https://example.com/releases/latest" /></label>
                        </div>
                        <div className="project-card-foot">
                          <span><ShieldCheck size={13} />Status endpoint returns only project state and release metadata.</span>
                          <button className="primary-button small-primary" onClick={() => saveProject(project)} disabled={busy || demo}><Check size={14} />Save remote settings</button>
                        </div>
                      </>
                    )}
                  </article>
                );
              }) : (
                <div className="glass-panel empty-state">
                  <span><TerminalSquare size={22} /></span>
                  <b>No projects registered</b>
                  <p>Create a project to generate its public identifier and configure client status.</p>
                </div>
              )}
              <aside className="notice-panel"><CircleAlert size={16} /><p><b>Safe remote control:</b> disabling a project blocks verification. The public status response can carry a message, version, and HTTPS update link. It never sends commands or runs downloaded code.</p></aside>
            </div>
          )}

          {section === "keys" && (
            <div className="section-stack">
              {showKeyForm && (
                <section className="glass-panel form-panel">
                  <div className="panel-heading">
                    <CardTitle icon={<KeyRound size={17} />} eyebrow="SMART KEY GENERATOR" title="Create license keys" detail="Generate unique keys with project scope, expiry, and notes." />
                    <button className="icon-button" onClick={() => setShowKeyForm(false)} aria-label="Close key form"><X size={16} /></button>
                  </div>
                  <form className="key-form-grid" onSubmit={createKeys}>
                    <label>Project<select required value={keyForm.projectId} onChange={(event) => setKeyForm((current) => ({ ...current, projectId: event.target.value }))}><option value="">Select a project…</option>{shownProjects.map((project) => <option value={project.id} key={project.id}>{project.name}</option>)}</select></label>
                    <label>Quantity<input type="number" min={1} max={100} value={keyForm.count} onChange={(event) => setKeyForm((current) => ({ ...current, count: Number(event.target.value) }))} /></label>
                    <label>Key prefix<input maxLength={12} value={keyForm.prefix} onChange={(event) => setKeyForm((current) => ({ ...current, prefix: event.target.value.toUpperCase() }))} /></label>
                    <label>Duration in days<input type="number" min={1} max={36500} value={keyForm.days} disabled={keyForm.lifetime} onChange={(event) => setKeyForm((current) => ({ ...current, days: Number(event.target.value) }))} /></label>
                    <label className="span-two">Custom key (optional, single key)<input maxLength={128} value={keyForm.customKey} onChange={(event) => setKeyForm((current) => ({ ...current, customKey: event.target.value.toUpperCase() }))} placeholder="Leave blank for secure random keys" /></label>
                    <label className="span-two">Internal note<input maxLength={500} value={keyForm.note} onChange={(event) => setKeyForm((current) => ({ ...current, note: event.target.value }))} placeholder="Plan, batch, or customer reference" /></label>
                    <label className="lifetime-check"><input type="checkbox" checked={keyForm.lifetime} onChange={(event) => setKeyForm((current) => ({ ...current, lifetime: event.target.checked }))} />Lifetime license</label>
                    <div className="form-submit-wrap"><button className="primary-button" disabled={busy}><Sparkles size={15} />Generate keys</button></div>
                  </form>
                </section>
              )}
              <section className="glass-panel table-panel">
                <div className="table-toolbar">
                  <div>
                    <div className="table-title"><KeyRound size={16} /><h2>License inventory</h2><span className="count-chip">{demo ? shownKeys.length : filteredTotal}</span></div>
                    <p>Manage status, expiry, and hardware bindings.</p>
                  </div>
                  <div className="table-controls">
                    <label className="search-control"><Search size={15} /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search key, HWID, project…" /></label>
                    <label className="select-control"><span className="sr-only">Filter by status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="expired">Expired</option><option value="revoked">Revoked</option><option value="banned">Banned</option></select><ChevronDown size={13} /></label>
                    <label className="select-control project-filter"><span className="sr-only">Filter by project</span><select value={selectedProjectId} onChange={(event) => setSelectedProjectId(event.target.value)}><option value="">All projects</option>{shownProjects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select><ChevronDown size={13} /></label>
                  </div>
                </div>
                {shownKeys.length ? (
                  <div className="table-scroll">
                    <table>
                      <thead><tr><th>LICENSE KEY</th><th>PROJECT</th><th>STATUS</th><th>DEVICE / HWID</th><th>EXPIRES</th><th>LAST SEEN</th><th>ACTIONS</th></tr></thead>
                      <tbody>
                        {shownKeys.map((item) => (
                          <tr key={item.id}>
                            <td><div className="key-cell"><span className="key-cell-icon"><KeyRound size={14} /></span><span><code>{item.key_code}</code><small>{item.note || "License"}</small></span><button className="copy-small" title="Copy key" onClick={() => copyValue(item.key_code)}><Copy size={13} /></button></div></td>
                            <td className="project-cell">{item.project_name ?? "Global / legacy"}</td>
                            <td><StatusPill status={item.status} /></td>
                            <td><span className="hwid-cell"><Smartphone size={13} />{item.hwid ?? "Not bound"}</span></td>
                            <td>{item.expires_at ? dateText(item.expires_at) : "Lifetime"}</td>
                            <td>{agoText(item.last_seen_at)}</td>
                            <td>
                              <div className="row-actions">
                                <button className="icon-button" title="Extend license" onClick={() => void extendKey(item)} disabled={busy || demo}><Clock3 size={14} /></button>
                                <button className="icon-button" title="Reset HWID" onClick={() => void keyAction(item, "reset_hwid")} disabled={busy || demo}><RefreshCw size={14} /></button>
                                <button className="icon-button" title={item.status === "active" ? "Revoke" : "Reactivate"} onClick={() => void keyAction(item, "toggle_status")} disabled={busy || demo || item.status === "banned"}><ShieldX size={14} /></button>
                                <button className="icon-button danger-icon" title="Delete" onClick={() => void keyAction(item, "delete")} disabled={busy || demo}><Trash2 size={14} /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <div className="table-empty"><Search size={20} /><b>No matching license keys</b><span>Clear your search or create a key for one of your projects.</span></div>}
                {!demo && (
                  <div className="table-footer">
                    <span>Showing {filteredTotal ? Math.min(filteredTotal, (page - 1) * 100 + 1) : 0}–{Math.min(filteredTotal, page * 100)} of {filteredTotal}</span>
                    <div>
                      <button className="icon-button" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}><ChevronLeft size={15} /></button>
                      <span>Page {page} / {pageCount}</span>
                      <button className="icon-button" disabled={page >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}><ChevronRight size={15} /></button>
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}

          {section === "devices" && (
            <div className="section-stack">
              <section className="glass-panel country-panel">
                <div className="panel-heading">
                  <CardTitle icon={<Globe2 size={17} />} eyebrow="GEOGRAPHIC SIGNAL" title="Authentication by country" detail="Request totals from Vercel's country header, last 30 days" />
                  <span className="data-source-chip">APPROXIMATE</span>
                </div>
                {topCountries.length ? (
                  <div className="country-list country-list-wide">
                    {topCountries.map((country, index) => {
                      const max = Math.max(1, ...topCountries.map((entry) => Number(entry.requests)));
                      return (
                        <div className="country-row" key={country.country_code}>
                          <span className="country-rank">{String(index + 1).padStart(2, "0")}</span>
                          <span className="country-name"><b>{countryName(country.country_code)}</b><small>{country.keys_seen} distinct keys observed</small></span>
                          <span className="country-track"><i style={{ width: `${Math.max(5, Number(country.requests) / max * 100)}%`, animationDelay: `${index * 75}ms` }} /></span>
                          <span className="country-count">{Number(country.requests).toLocaleString("en")}</span>
                        </div>
                      );
                    })}
                  </div>
                ) : <div className="empty-inline"><Globe2 size={20} />No country headers have been recorded yet.</div>}
                <p className="data-note"><CircleAlert size={12} />Country is derived only from the trusted Vercel header. It is not GPS or exact user location.</p>
              </section>
              <section className="glass-panel table-panel">
                <div className="table-toolbar">
                  <div>
                    <div className="table-title"><Smartphone size={16} /><h2>Bound devices &amp; HWIDs</h2><span className="count-chip">{shownDevices.length}</span></div>
                    <p>One device binding per active license by default.</p>
                  </div>
                  <span className="table-caption"><Database size={13} />SERVER-RECORDED</span>
                </div>
                {shownDevices.length ? (
                  <div className="table-scroll">
                    <table>
                      <thead><tr><th>DEVICE HWID</th><th>LICENSE KEY</th><th>PROJECT</th><th>COUNTRY</th><th>LAST IP</th><th>LAST SEEN</th><th>STATUS</th></tr></thead>
                      <tbody>
                        {shownDevices.map((device) => (
                          <tr key={device.id}>
                            <td><span className="hwid-cell"><Smartphone size={13} /><code>{device.hwid}</code></span></td>
                            <td><code className="subtle-code">{device.key_code}</code></td>
                            <td>{device.project_name ?? "Global / legacy"}</td>
                            <td><span className="country-tag"><Globe2 size={12} />{device.country_code ? countryName(device.country_code) : "Unknown"}</span></td>
                            <td><code className="subtle-code">{device.last_ip ?? "—"}</code></td>
                            <td>{agoText(device.last_seen_at)}</td>
                            <td><StatusPill status={device.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <div className="table-empty"><Smartphone size={20} /><b>No bound devices yet</b><span>Device details appear when a license is verified and an HWID is bound.</span></div>}
              </section>
            </div>
          )}

          {section === "activity" && (
            <section className="glass-panel table-panel">
              <div className="table-toolbar">
                <div>
                  <div className="table-title"><Activity size={16} /><h2>Authentication &amp; admin activity</h2><span className="count-chip">{shownLogs.length}</span></div>
                  <p>Auditable verification outcomes, device changes, and project actions.</p>
                </div>
                <label className="search-control"><Search size={15} /><input value={activitySearch} onChange={(event) => setActivitySearch(event.target.value)} placeholder="Search event, key, project…" /></label>
              </div>
              {shownLogs.length ? (
                <div className="table-scroll">
                  <table>
                    <thead><tr><th>EVENT</th><th>LICENSE / PROJECT</th><th>DEVICE</th><th>RESULT</th><th>COUNTRY / IP</th><th>DETAILS</th><th>TIME</th></tr></thead>
                    <tbody>
                      {shownLogs.map((log) => (
                        <tr key={log.id}>
                          <td><span className="event-name"><span className={`event-icon ${log.success ? "event-success" : "event-failed"}`}>{log.success ? <Check size={13} /> : <ShieldX size={13} />}</span>{log.action.replaceAll("_", " ")}</span></td>
                          <td><span className="stacked-cell"><code>{log.key_code}</code><small>{log.project_name ?? "Global / legacy"}</small></span></td>
                          <td>{log.hwid ? <span className="hwid-cell"><Smartphone size={12} />{log.hwid}</span> : "—"}</td>
                          <td><span className={`result-pill ${log.success ? "result-ok" : "result-no"}`}><i />{log.success ? "Success" : "Rejected"}</span></td>
                          <td><span className="stacked-cell"><b>{log.country_code ? countryName(log.country_code) : "Unknown"}</b><small>{log.ip_address ?? "—"}</small></span></td>
                          <td className="reason-cell">{log.reason}</td>
                          <td>{agoText(log.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <div className="table-empty"><Activity size={20} /><b>No events found</b><span>Project verifications and administrative changes will be listed here.</span></div>}
            </section>
          )}

          {section === "freekeys" && (
            <div className="section-stack">
              <section className="glass-panel form-panel">
                <div className="panel-heading">
                  <CardTitle icon={<Link2 size={17} />} eyebrow="LINK GATE" title="Shortlink & anti-abuse" detail="Global defaults for the public free-key claim flow. Project-bound overrides use the same shape." />
                </div>
                <div className="key-form-grid">
                  <div className="freekey-toggle-row span-two">
                    <div><b>Enable free-key gate</b><small>Kill switch. When off, /get-key shows a disabled state and /api/freekey/start returns DISABLED.</small></div>
                    <button className={`toggle-button ${freeKeySettings.enabled ? "toggle-on" : ""}`} onClick={() => setFreeKeySettings((current) => ({ ...current, enabled: !current.enabled }))} disabled={demo || busy} aria-label="Toggle gate"><i /></button>
                  </div>
                  <div className="freekey-toggle-row span-two">
                    <div><b>VPN / proxy check</b><small>Optional paid IP-intelligence lookup. Costs per request and is a deterrent, not a guarantee.</small></div>
                    <button className={`toggle-button ${freeKeySettings.vpn_check_enabled ? "toggle-on" : ""}`} onClick={() => setFreeKeySettings((current) => ({ ...current, vpn_check_enabled: !current.vpn_check_enabled }))} disabled={demo || busy} aria-label="Toggle vpn check"><i /></button>
                  </div>
                  <label className="span-two">Shortlink destination template<input maxLength={500} value={freeKeySettings.shortlink_template} onChange={(event) => setFreeKeySettings((current) => ({ ...current, shortlink_template: event.target.value }))} placeholder="https://work.ink/?dest={destination}" disabled={demo} /></label>
                  <label>Key duration (hours)<input type="number" min={1} max={8760} value={freeKeySettings.key_duration_hours} onChange={(event) => setFreeKeySettings((current) => ({ ...current, key_duration_hours: Number(event.target.value) }))} disabled={demo} /></label>
                  <label>Cooldown (hours)<input type="number" min={0} max={8760} value={freeKeySettings.cooldown_hours} onChange={(event) => setFreeKeySettings((current) => ({ ...current, cooldown_hours: Number(event.target.value) }))} disabled={demo} /></label>
                  <label>Daily cap<input type="number" min={1} max={100000} value={freeKeySettings.daily_cap} onChange={(event) => setFreeKeySettings((current) => ({ ...current, daily_cap: Number(event.target.value) }))} disabled={demo} /></label>
                  <label>Project binding<select disabled value="" onChange={() => undefined}><option value="">Global / unbound (default row)</option></select></label>
                  <div className="form-submit-wrap span-two"><button className="primary-button" onClick={saveFreeKeySettings} disabled={busy || demo}><Check size={15} />Save gate settings</button></div>
                </div>
                <p className="form-footnote">Use {"{destination}"} as the placeholder for the callback URL, or set SHORTLINK_API_URL + SHORTLINK_API_KEY for dynamic creation. The webhook postback must carry SHORTLINK_WEBHOOK_SECRET.</p>
              </section>

              <section className="glass-panel form-panel">
                <div className="panel-heading">
                  <CardTitle icon={<Activity size={17} />} eyebrow="CIRCUIT BREAKER" title="Today's issued vs cap" detail="Hard ceiling on free keys minted in the last 24 hours." />
                  <span className="count-chip">{freeKeyStats.today_claimed} / {freeKeyStats.daily_cap}</span>
                </div>
                <div className="freekey-meter"><span className="freekey-meter-track"><i style={{ width: `${freeKeyCapPct}%` }} /></span><span>{freeKeyCapPct}% used</span></div>
                <p className="form-footnote">When the cap is reached, /api/freekey/start returns DAILY_CAP_REACHED until the window rolls over.</p>
              </section>

              <section className="glass-panel table-panel">
                <div className="table-toolbar">
                  <div>
                    <div className="table-title"><Link2 size={16} /><h2>Live claim tokens</h2><span className="count-chip">{shownFreeKeyTokens.length}</span></div>
                    <p>pending / claimed / expired, with fingerprint hash and truncated IP for abuse spotting.</p>
                  </div>
                  <span className="table-caption"><Database size={13} />SERVER-RECORDED</span>
                </div>
                {shownFreeKeyTokens.length ? (
                  <div className="table-scroll">
                    <table>
                      <thead><tr><th>TOKEN STATE</th><th>FINGERPRINT</th><th>IP</th><th>ISSUED KEY</th><th>CREATED</th><th>EXPIRES</th></tr></thead>
                      <tbody>
                        {shownFreeKeyTokens.map((tok) => (
                          <tr key={tok.token}>
                            <td><span className={`freekey-status freekey-${tok.status}`}><i />{tok.status}</span></td>
                            <td><span className="hwid-cell"><ShieldCheck size={12} /><code>{tok.fingerprint_hash ? `${tok.fingerprint_hash.slice(0, 10)}…` : "—"}</code></span></td>
                            <td><code className="subtle-code">{tok.ip ?? "—"}</code></td>
                            <td><code className="subtle-code">{tok.claimed_key_code ?? "—"}</code></td>
                            <td>{agoText(tok.created_at)}</td>
                            <td>{dateText(tok.expires_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <div className="table-empty"><Link2 size={20} /><b>No tokens yet</b><span>Tokens appear when a visitor presses Get Key on /get-key.</span></div>}
              </section>

              <aside className="notice-panel"><CircleAlert size={16} /><p><b>Known limitations:</b> browser fingerprinting deters casual abuse but a different browser, incognito window, or cleared cache yields a new fingerprint. Combine with IP, cooldown, and daily cap. VPN detection reduces abuse but does not stop a motivated attacker rotating residential proxies.</p></aside>
            </div>
          )}

          {section === "trash" && (
            <div className="section-stack">
              {shownTrash.length ? shownTrash.map((project) => (
                <article className="glass-panel project-card project-disabled" key={project.id}>
                  <div className="project-card-head">
                    <span className="project-symbol"><Trash2 size={19} /></span>
                    <div className="project-heading-copy">
                      <div><h2>{project.name}</h2><StatusPill status="revoked" /></div>
                      <p>Deleted {agoText(project.deleted_at)} · {project.license_count ?? "0"} linked keys</p>
                    </div>
                    <div className="project-actions">
                      <button className="icon-button" title="Restore project" onClick={() => void projectAction(project, "restore")} disabled={busy || demo}><RefreshCw size={15} /></button>
                      <button className="icon-button danger-icon" title="Purge permanently" onClick={() => void projectAction(project, "purge")} disabled={busy || demo}><Trash2 size={15} /></button>
                    </div>
                  </div>
                  <div className="project-key-box">
                    <div><small>PUBLIC PROJECT KEY · CLIENT-SIDE IDENTIFIER</small><code>{project.public_key}</code></div>
                    <button className="icon-button" onClick={() => copyValue(project.public_key)} aria-label="Copy project key"><Copy size={15} /></button>
                  </div>
                </article>
              )) : (
                <div className="glass-panel empty-state">
                  <span><Trash2 size={22} /></span>
                  <b>Trash is empty</b>
                  <p>Deleted projects appear here until they are restored or purged.</p>
                </div>
              )}
              <aside className="notice-panel"><CircleAlert size={16} /><p><b>Soft delete:</b> trashed projects stop client verification immediately but keep their keys and logs. Purging removes the project row permanently.</p></aside>
            </div>
          )}

          {section === "setup" && (
            <div className="section-stack">
              <section className="glass-panel setup-hero">
                <span className="setup-orbit" />
                <div className="setup-hero-icon"><ShieldCheck size={27} /></div>
                <div>
                  <span className="page-eyebrow"><i />SERVER-SIDE SECURITY</span>
                  <h2>Keep secrets out of your public repository.</h2>
                  <p>Set your own KeyAuth credentials and database connection in Vercel. Nothing in this repository is a live credential.</p>
                </div>
              </section>

              <section className="glass-panel setup-section">
                <CardTitle icon={<LockKeyhole size={17} />} eyebrow="VERCEL SETTINGS" title="Environment variables" detail="Open Vercel → Project → Settings → Environment Variables. Add values for Production, then redeploy." />
                <div className="env-grid">
                  <div className="env-row env-heading"><span>VARIABLE</span><span>PURPOSE</span></div>
                  <div className="env-row"><code>KEYAUTH_NAME</code><span>Exact KeyAuth application name (case-sensitive, spaces included).</span></div>
                  <div className="env-row"><code>KEYAUTH_OWNERID</code><span>Owner ID from KeyAuth Application Credentials.</span></div>
                  <div className="env-row"><code>KEYAUTH_APP_VERSION</code><span>Version string sent during KeyAuth init (e.g. 1.0).</span></div>
                  <div className="env-row"><code>KEYAUTH_BASE_URL</code><span>KeyAuth API 1.3 endpoint. Default: https://keyauth.win/api/1.3/</span></div>
                  <div className="env-row"><code>KEYAUTH_ADMIN_HWID</code><span>Fixed HWID for admin logins. Must be 20+ characters. Default: XANOUAR-ADMIN-PANEL-01.</span></div>
                  <div className="env-row"><code>ADMIN_SESSION_SECRET</code><span>HMAC-SHA256 signing secret for the HttpOnly session cookie. Generate with openssl rand -hex 32.</span></div>
                  <div className="env-row"><code>DATABASE_URL</code><span>PostgreSQL connection URI. Use Supabase Transaction pooler (port 6543) for Vercel.</span></div>
                  <div className="env-row"><code>DATABASE_CA_CERT</code><span>Optional PEM certificate for private CA PostgreSQL hosts.</span></div>
                  <div className="env-row"><code>COOKIE_SECURE</code><span>Default true on HTTPS. Set false only for localhost HTTP development.</span></div>
                  <div className="env-row"><code>DEFAULT_KEY_PREFIX</code><span>Prefix for generated license keys. Default: XKS.</span></div>
                  <div className="env-row"><code>NEXT_PUBLIC_APP_URL</code><span>Public origin used to build /get-key callback destinations.</span></div>
                  <div className="env-row"><code>SHORTLINK_WEBHOOK_SECRET</code><span>Shared secret required on /api/freekey/webhook postbacks.</span></div>
                  <div className="env-row"><code>SHORTLINK_API_URL / SHORTLINK_API_KEY</code><span>Optional dynamic shortlink creation.</span></div>
                  <div className="env-row"><code>IP_INTELLIGENCE_API_URL</code><span>Optional paid VPN/proxy lookup endpoint.</span></div>
                </div>
                <div className="setup-callout"><CircleAlert size={15} /><span>Do not add ADMIN_PANEL_PASSWORD, SUPABASE_URL, SUPABASE_SECRET_KEY, or PUBLISHABLE_KEY — this application does not use them. Never prefix server-side secrets with NEXT_PUBLIC_.</span></div>
              </section>

              <div className="setup-two-col">
                <section className="glass-panel setup-section">
                  <CardTitle icon={<KeyRound size={17} />} eyebrow="KEYAUTH SETUP" title="Administrator authentication" detail="The panel uses KeyAuth API 1.3 license verification instead of a static password." />
                  <ol className="setup-steps">
                    <li><b>1</b><span>Create an application at <a href="https://keyauth.cc/app/?page=apps" target="_blank" rel="noreferrer">keyauth.cc/app</a> and note the Application Name and Owner ID.</span></li>
                    <li><b>2</b><span>Navigate to Licenses, create a new license with your desired duration (Lifetime recommended for admin), and copy the generated key.</span></li>
                    <li><b>3</b><span>Enter KEYAUTH_NAME, KEYAUTH_OWNERID, KEYAUTH_APP_VERSION, KEYAUTH_BASE_URL, and KEYAUTH_ADMIN_HWID in Vercel Environment Variables.</span></li>
                    <li><b>4</b><span>Use the copied license key as your administrator password on the sign-in page. To revoke access, delete or ban the license in KeyAuth — the panel locks immediately.</span></li>
                  </ol>
                  <a className="inline-external" href="https://docs.keyauth.cc/api/getting-started/initialization" target="_blank" rel="noreferrer">KeyAuth API 1.3 documentation<ExternalLink size={13} /></a>
                </section>

                <section className="glass-panel setup-section">
                  <CardTitle icon={<Database size={17} />} eyebrow="POSTGRESQL" title="Initialize the database" detail="Use the Supabase SQL Editor or a trusted migration connection." />
                  <ol className="setup-steps">
                    <li><b>1</b><span>Create a Supabase project and open its SQL Editor.</span></li>
                    <li><b>2</b><span>Run the full <code>sql/schema.sql</code> script. It is idempotent and preserves existing license data.</span></li>
                    <li><b>3</b><span>Open Connect → Connection pooling → Transaction pooler. Copy the URI (port 6543, host aws-0-...pooler.supabase.com).</span></li>
                    <li><b>4</b><span>Set the URI as DATABASE_URL in Vercel. The direct connection (port 5432) is IPv6-only on the free tier and will timeout from Vercel.</span></li>
                  </ol>
                  <a className="inline-external" href="https://supabase.com/docs/guides/database/connection-pooling" target="_blank" rel="noreferrer">Supabase connection pooling guide<ExternalLink size={13} /></a>
                </section>
              </div>

              <section className="glass-panel setup-section">
                <CardTitle icon={<Zap size={17} />} eyebrow="DEPLOYMENT" title="Deploy on Vercel" detail="Import the public GitHub repository as a Next.js project." />
                <ol className="setup-steps">
                  <li><b>1</b><span>Push this repository to GitHub and import it into Vercel as a Next.js project.</span></li>
                  <li><b>2</b><span>Add all environment variables from the table above for Production. Redeploy after any change.</span></li>
                  <li><b>3</b><span>Run <code>sql/schema.sql</code> in Supabase SQL Editor, then open the deployment URL and sign in with your KeyAuth license key.</span></li>
                </ol>
                <a className="inline-external" href="https://vercel.com/docs/environment-variables" target="_blank" rel="noreferrer">Vercel environment variable guide<ExternalLink size={13} /></a>
              </section>

              <section className="glass-panel setup-section">
                <CardTitle icon={<FileCode2 size={17} />} eyebrow="CLIENT SDK" title="Connect your app or mod menu" detail="See examples/Auth.h for a C++17 client using libcurl and nlohmann/json." />
                <div className="integration-grid">
                  <div><span className="method-badge">POST</span><code>/api/YourAuth</code><small>Submit projectKey, key, and HWID to verify a project-bound license.</small></div>
                  <div><span className="method-badge method-get">GET</span><code>/api/project/status?projectKey=…</code><small>Read enabled state, message, latestVersion, and updateUrl.</small></div>
                  <div><span className="method-badge">POST</span><code>/api/freekey/start</code><small>Begin the public shortlink claim flow for a project.</small></div>
                  <div><span className="method-badge method-get">GET</span><code>/api/freekey/status?token=…</code><small>Refresh-safe poll for pending / claimed / expired state.</small></div>
                </div>
                <div className="setup-callout"><ShieldCheck size={15} /><span>The public project key is an identifier embedded in your client. Treat it as discoverable, not as a secret. The admin license key and database credentials never belong in client code.</span></div>
              </section>
            </div>
          )}
        </div>

        <footer className="app-footer">
          <span>© {new Date().getFullYear()} XANOUAR KEYAUTH SQL</span>
          <span><i /> {demo ? "READ-ONLY SAMPLE" : "ADMIN SESSION PROTECTED"}</span>
          <a href="https://t.me/XANOUAR" target="_blank" rel="noreferrer">Telegram <ExternalLink size={12} /></a>
        </footer>
      </main>
      {toast && <div className="toast"><CircleAlert size={15} />{toast}</div>}
    </div>
  );
}
