import { useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { IOSENSE } from "./iosense.config";
import { looksLikeSessionToken, setToken, signInWithSso } from "./auth";

export default function SignIn({ message, onSignedIn }: { message?: string; onSignedIn: () => void }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const v = value.trim();
    if (!v || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (looksLikeSessionToken(v)) setToken(v);
      else await signInWithSso(v);
      onSignedIn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto mt-10 max-w-lg rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.05),0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex items-center gap-2.5">
        <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
          <KeyRound className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-[15px] font-bold text-slate-800">Sign in with IOsense</h2>
          <p className="text-xs text-slate-400">{IOSENSE.apiUrl}</p>
        </div>
      </div>

      {(error ?? message) && (
        <p className={`mt-4 rounded-lg px-3 py-2 text-xs ${error ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>
          {error ?? message}
        </p>
      )}

      <form
        className="mt-4 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label className="block">
          <span className="text-xs font-semibold text-slate-600">SSO token</span>
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            spellCheck={false}
            autoComplete="off"
            placeholder="Paste your IOsense SSO token"
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-slate-700 placeholder:text-slate-400 focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </label>
        <p className="text-[11px] leading-relaxed text-slate-500">
          In IOsense open <b>Profile → Generate Token</b> and click <b>Sso Token Copy</b>. The token is exchanged for a
          session that stays in this browser tab only.
        </p>
        <button
          type="submit"
          disabled={!value.trim() || busy}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
        >
          {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
