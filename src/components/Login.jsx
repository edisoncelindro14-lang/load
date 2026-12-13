import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { User, Lock, ArrowRight, Eye, EyeOff } from "lucide-react";
import toast from "react-hot-toast";
import { supabase } from "../lib/supabase";
import { saveMemberSession } from "../lib/auth";
import { getLastUsedLogin, getSavedLogins, saveLogin } from "../lib/loginCredentials";
import { saveResellerRef, clearResellerRef } from "../lib/resellerRef";
import { Button, Input, Label } from "./ui";

const LOGO_URL = "https://media.base44.com/images/public/6b1c2989db357b74cd66f946/ed4843d23e098e5a0294a7f4df8f6292_Firefly.png";

export default function Login() {
  const nav = useNavigate();
  const [form, setForm] = useState({ username: "", password: "" });
  // Password stays visible by default, including when a saved login is auto-filled.
  const [showPwd, setShowPwd] = useState(true);
  const [busy, setBusy] = useState(false);
  const [savedLogins, setSavedLogins] = useState([]);

  // Prefill the credential used last on this device so it never has to be retyped.
  useEffect(() => {
    const last = getLastUsedLogin();
    if (last) setForm({ username: last.username, password: last.password });
    setSavedLogins(getSavedLogins());
  }, []);

  function fillSavedLogin(entry) {
    setForm({ username: entry.username, password: entry.password });
    setShowPwd(true);
  }

  async function submit(e) {
    e.preventDefault();
    if (!form.username || !form.password) {
      toast.error("Please enter username and password");
      return;
    }
    setBusy(true);
    try {
      const { data: members, error } = await supabase
        .from("members")
        .select("*")
        .eq("username", form.username)
        .limit(1);
      if (error) throw error;
      const member = members?.[0];
      if (!member || member.password !== form.password) {
        toast.error("Invalid username or password");
        setBusy(false);
        return;
      }
      saveMemberSession(member.id, member.username);
      // Remember this credential on the device (most recent becomes the default).
      saveLogin(form.username, form.password);
      setSavedLogins(getSavedLogins());
      // Keep the member locked to the reseller they registered under.
      if (member.referrer_id) {
        const { data: ref } = await supabase.from("members").select("username").eq("id", member.referrer_id).limit(1);
        if (ref?.[0]?.username) saveResellerRef(ref[0].username);
      } else {
        clearResellerRef();
      }
      toast.success(`Welcome back, ${member.full_name}!`);
      nav("/Dashboard");
    } catch (err) {
      toast.error(err.message || "Login failed. Please try again.");
    }
    setBusy(false);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#e3ecf9] via-[#f2f7fd] to-[#d8e5f5] flex items-center justify-center p-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <div className="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-8 text-center">
            <img src={LOGO_URL} alt="Konect" className="w-20 h-20 rounded-2xl mx-auto mb-4 object-cover shadow-lg" />
            <h1 className="text-2xl font-bold text-white">Konect Member Log In</h1>
          </div>
          <form onSubmit={submit} className="p-8 space-y-5">
            <h2 className="text-xl font-bold text-gray-900 text-center">Member Login</h2>
            <div className="space-y-2">
              <Label>Username</Label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <Input
                  value={form.username}
                  onChange={e => setForm({ ...form, username: e.target.value })}
                  placeholder="Enter your username"
                  className="pl-12"
                  focus="blue"
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Password</Label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <Input
                  type={showPwd ? "text" : "password"}
                  value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                  placeholder="Enter your password"
                  className="pl-12 pr-12"
                  focus="blue"
                  required
                />
                <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPwd ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
            {savedLogins.length > 0 && (
              <div className="space-y-2">
                <Label>Saved on this device</Label>
                <div className="flex flex-wrap gap-2">
                  {savedLogins.map(entry => {
                    const active = entry.username.toLowerCase() === form.username.toLowerCase();
                    return (
                      <button
                        key={entry.username}
                        type="button"
                        onClick={() => fillSavedLogin(entry)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-medium transition-colors ${active ? "border-blue-400 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-600 hover:border-blue-300 hover:bg-blue-50/60"}`}
                      >
                        <User className="w-4 h-4" /> {entry.username}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-gray-500">Tap an account to fill in both fields.</p>
              </div>
            )}
            <Button type="submit" disabled={busy} className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white h-12 rounded-xl font-bold">
              {busy ? "Signing in..." : "Login"} <ArrowRight className="ml-2 w-5 h-5" />
            </Button>
            <p className="text-center text-gray-600">Don't have an account? <Link to="/Register" className="text-blue-600 font-semibold hover:underline">Register here</Link></p>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
