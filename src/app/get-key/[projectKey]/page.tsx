"use client";
import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { Copy, Check, AlertCircle, Loader2, ShieldAlert } from "lucide-react";

export default function GetKeyPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const projectKey = (params.projectKey as string) || "global";
  const tokenFromUrl = searchParams.get("t");

  const [state, setState] = useState<"idle" | "redirecting" | "pending" | "claimed" | "expired" | "error">("idle");
  const [message, setMessage] = useState("");
  const [keyData, setKeyData] = useState<{ key: string; expiry: string } | null>(null);
  const [token, setToken] = useState<string | null>(tokenFromUrl);
  const [copied, setCopied] = useState(false);

  const generateFingerprint = async () => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.textBaseline = "top";
      ctx.font = "14px 'Arial'";
      ctx.fillText("XANOUAR-FP-TEST", 2, 2);
    }
    const canvasData = canvas.toDataURL();
    const data = `${navigator.userAgent}|${navigator.language}|${screen.width}x${screen.height}|${screen.colorDepth}|${new Date().getTimezoneOffset()}|${canvasData}`;
    const encoder = new TextEncoder();
    const buffer = await crypto.subtle.digest("SHA-256", encoder.encode(data));
    return Array.from(new Uint8Array(buffer)).map(b => b.toString(16).padStart(2, "0")).join("");
  };

  useEffect(() => {
    if (tokenFromUrl) {
      setToken(tokenFromUrl);
      localStorage.setItem(`freekey_token_${projectKey}`, tokenFromUrl);
    } else {
      const saved = localStorage.getItem(`freekey_token_${projectKey}`);
      if (saved) setToken(saved);
    }
  }, [tokenFromUrl, projectKey]);

  useEffect(() => {
    if (!token) return;
    const checkStatus = async () => {
      try {
        const res = await fetch(`/api/freekey/status?token=${encodeURIComponent(token)}`);
        const data = await res.json();
        if (data.status === "claimed") {
          setState("claimed");
          setKeyData({ key: data.key, expiry: data.expiry });
        } else if (data.status === "expired") {
          setState("expired");
          localStorage.removeItem(`freekey_token_${projectKey}`);
        } else if (data.status === "pending") {
          setState("pending");
        }
      } catch (e) { console.error(e); }
    };
    
    checkStatus();
    if (state === "pending") {
      const interval = setInterval(checkStatus, 5000);
      return () => clearInterval(interval);
    }
  }, [token, projectKey, state]);

  const handleStart = async () => {
    setState("redirecting");
    const fingerprintHash = await generateFingerprint();
    try {
      const res = await fetch("/api/freekey/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectKey: projectKey === "global" ? null : projectKey, fingerprintHash }),
      });
      const data = await res.json();
      if (!res.ok) {
        setState("error");
        setMessage(data.message || "Failed to start. Please try again later.");
        return;
      }
      setToken(data.token);
      localStorage.setItem(`freekey_token_${projectKey}`, data.token);
      window.location.href = data.redirectUrl;
    } catch (e) {
      setState("error");
      setMessage("Network error. Please try again.");
    }
  };

  const copyKey = () => {
    if (keyData) {
      navigator.clipboard.writeText(keyData.key);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <main className="min-h-screen bg-[#0a0a0c] text-[#e1e1e6] flex flex-col items-center justify-center p-4 font-sans">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <img src="/xanouar-dragon.webp" alt="XANOUAR" className="w-16 h-16 mx-auto mb-4 rounded-xl border border-white/10 shadow-lg shadow-cyan-500/10" />
          <h1 className="text-2xl font-bold tracking-tight text-white mb-2">Get Your Free Key</h1>
          <p className="text-sm text-gray-400">Complete the shortlink to unlock your temporary access key.</p>
        </div>

        <div className="glass-panel p-6 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl shadow-2xl">
          {state === "idle" && (
            <div className="text-center space-y-6">
              <div className="p-4 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 text-sm">
                <p>1. Click the button below.</p>
                <p>2. Complete the required steps on the next page.</p>
                <p>3. Return here to receive your key.</p>
              </div>
              <button onClick={handleStart} className="primary-button w-full">
                Get Key <span className="text-cyan-200">→</span>
              </button>
            </div>
          )}

          {state === "redirecting" && (
            <div className="text-center space-y-4 py-8">
              <Loader2 className="w-8 h-8 animate-spin text-cyan-400 mx-auto" />
              <p className="text-gray-300">Preparing your secure link...</p>
            </div>
          )}

          {state === "pending" && (
            <div className="text-center space-y-4 py-8">
              <Loader2 className="w-8 h-8 animate-spin text-cyan-400 mx-auto" />
              <p className="text-gray-300">Waiting for completion...</p>
              <p className="text-xs text-gray-500">Do not close this tab. Return here after finishing the steps.</p>
            </div>
          )}

          {state === "claimed" && keyData && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-green-300 text-sm flex items-center gap-2">
                <Check className="w-4 h-4" /> Key successfully generated!
              </div>
              <div className="relative">
                <input readOnly value={keyData.key} className="w-full bg-black/40 border border-white/10 rounded-lg py-3 px-4 pr-12 text-cyan-300 font-mono text-sm focus:outline-none focus:border-cyan-500/50" />
                <button onClick={copyKey} className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-md hover:bg-white/10 text-gray-400 hover:text-white transition-colors">
                  {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
              <div className="text-xs text-gray-500 space-y-1">
                <p>Expires: {new Date(keyData.expiry).toLocaleString()}</p>
                <p className="text-cyan-400/80">Cooldown applies for future claims.</p>
              </div>
            </div>
          )}

          {state === "expired" && (
            <div className="text-center space-y-4 py-4">
              <AlertCircle className="w-8 h-8 text-amber-400 mx-auto" />
              <p className="text-gray-300">This session has expired.</p>
              <button onClick={() => { setState("idle"); setToken(null); localStorage.removeItem(`freekey_token_${projectKey}`); }} className="mt-2 text-sm text-cyan-400 hover:text-cyan-300 underline">
                Start over
              </button>
            </div>
          )}

          {state === "error" && (
            <div className="text-center space-y-4 py-4">
              <ShieldAlert className="w-8 h-8 text-red-400 mx-auto" />
              <p className="text-gray-300 text-sm">{message}</p>
              <button onClick={() => setState("idle")} className="mt-2 text-sm text-cyan-400 hover:text-cyan-300 underline">
                Try again
              </button>
            </div>
          )}
        </div>
        
        <p className="text-center text-xs text-gray-600 mt-6">
          Protected by XANOUAR KeyAuth SQL. Fingerprinting and IP checks apply.
        </p>
      </div>
    </main>
  );
}
