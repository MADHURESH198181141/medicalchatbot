"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();

  const handleLogin = async () => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) setError(error.message);
    else router.push("/"); // Go to Chat
  };

  return (
    <div className="flex h-screen items-center justify-center bg-slate-50">
      <div className="w-full max-w-sm bg-white p-6 rounded-xl shadow-lg space-y-4">
        <h1 className="text-2xl font-bold text-center">Medical App Login</h1>
        {error && <p className="text-red-500 text-sm text-center">{error}</p>}
        
        <Input placeholder="Email" onChange={(e) => setEmail(e.target.value)} />
        <Input type="password" placeholder="Password" onChange={(e) => setPassword(e.target.value)} />
        
        <Button className="w-full bg-blue-600" onClick={handleLogin}>Log In</Button>
        
        <div className="text-center text-sm">
          Don't have an account? <Link href="/signup" className="text-blue-600 underline">Sign up</Link>
        </div>
      </div>
    </div>
  );
}