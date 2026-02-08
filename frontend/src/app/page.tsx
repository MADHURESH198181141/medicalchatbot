"use client";
import { useEffect, useState, useRef } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Send, LogOut, Bot, User, Menu, Plus,
  ShieldCheck, Mic, MicOff, Volume2, Square, MessageSquare, Trash2,
  Paperclip, FileText, X, Settings
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

const ADMIN_EMAIL = "msj72359@gmail.com";

type Message = {
  id?: number;
  role: string;
  content: string;
  sources?: string[];
};

type Profile = {
  name: string;
  age: string;
  condition: string;
  allergies: string;
};

type Session = {
  id: string;
  title: string;
  created_at: string;
};

export default function Chat() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);

  // State
  const [sessions, setSessions] = useState<Session[]>([]); // Sidebar list
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null); // Active Chat ID
  const [messages, setMessages] = useState<Message[]>([]); // Messages for active chat

  const [input, setInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [attachment, setAttachment] = useState<File | null>(null); // For temporary file
  const [profile, setProfile] = useState<Profile>({ name: "", age: "", condition: "", allergies: "" });
  const [language, setLanguage] = useState("English"); // Default
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // --- HELPER: GET DYNAMIC API URL ---
  const getApiUrl = () => {
    // This grabs the current IP from the browser window (localhost or 10.x.x.x)
    return `${window.location.protocol}//${window.location.hostname}:8000`;
  };

  // 1. INITIAL LOAD (User + Sidebar List)
  useEffect(() => {
    const initData = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.push("/login"); return; }
      setUser(session.user);

      // Load Sidebar History (Sessions)
      fetchSessions(session.user.id);

      // Load Profile from localStorage
      const savedProfile = localStorage.getItem("patientProfile");
      if (savedProfile) {
        setProfile(JSON.parse(savedProfile));
      }

      setLoading(false);
    };
    initData();
  }, [router]);

  // 2. Load Messages when Sidebar Item is clicked
  useEffect(() => {
    if (!currentSessionId) {
      setMessages([]); // Clear chat if "New Chat" is selected
      return;
    }

    const loadMessages = async () => {
      const { data } = await supabase
        .from("chat_history")
        .select("role, content") // We need to fetch sources too if you saved them
        .eq("session_id", currentSessionId)
        .order("created_at", { ascending: true });

      if (data) setMessages(data);
    };
    loadMessages();
  }, [currentSessionId]);

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, chatLoading]);

  // --- API FUNCTIONS ---

  const fetchSessions = async (userId: string) => {
    const { data } = await supabase
      .from("chat_sessions")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (data) setSessions(data);
  };

  const createNewSession = async (firstMessage: string) => {
    if (!user) return null;

    // Create a title from the first 30 chars
    const title = firstMessage.length > 30 ? firstMessage.substring(0, 30) + "..." : firstMessage;

    const { data, error } = await supabase
      .from("chat_sessions")
      .insert({ user_id: user.id, title: title })
      .select()
      .single();

    if (data) {
      setSessions((prev) => [data, ...prev]); // Add to sidebar immediately
      setCurrentSessionId(data.id); // Set as active
      return data.id;
    }
    return null;
  };

  const deleteSession = async (e: any, sessionId: string) => {
    e.stopPropagation(); // Stop clicking the button from selecting the chat
    if (!confirm("Delete this chat?")) return;

    await supabase.from("chat_sessions").delete().eq("id", sessionId);
    setSessions((prev) => prev.filter(s => s.id !== sessionId));
    if (currentSessionId === sessionId) {
      setCurrentSessionId(null);
      setMessages([]);
    }
  };

  // --- SEND LOGIC ---

  const sendMessage = async () => {
    // 1. Validation: Don't send if empty AND no file
    if (!input.trim() && !attachment) return;

    const userMsg = input;
    const currentAttachment = attachment; // Copy to local var

    // Clear UI immediately
    setInput("");
    setAttachment(null);

    // 2. SESSION LOGIC: Ensure we have an Active Chat ID
    let activeId = currentSessionId;
    if (!activeId) {
      // If this is a new chat, create a session first!
      activeId = await createNewSession(userMsg || "Image Analysis");
    }

    // 3. Update UI (Optimistic update)
    const uiMsg: Message = {
      role: "user",
      content: userMsg + (currentAttachment ? `\n\n📎 [Attached: ${currentAttachment.name}]` : "")
    };
    setMessages((prev) => [...prev, uiMsg]);
    setChatLoading(true);

    // 4. Save User Message to Supabase
    if (user && activeId) {
      await supabase.from("chat_history").insert({
        user_id: user.id,
        session_id: activeId,
        role: "user",
        content: uiMsg.content
      });
    }

    try {
      let data;

      // DYNAMIC URL
      const API_BASE = getApiUrl();

      // === SCENARIO A: Visual Analysis (File Attached) ===
      if (currentAttachment) {
        const formData = new FormData();
        formData.append("file", currentAttachment);

        const res = await fetch(`${API_BASE}/analyze`, {
          method: "POST",
          body: formData
        });
        if (!res.ok) throw new Error("Backend Analysis Failed");
        data = await res.json();
      }
      // === SCENARIO B: Normal Text Chat (RAG) ===
      else {
        const res = await fetch(`${API_BASE}/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question: userMsg,
            // 👇 SEND PROFILE & LANGUAGE
            profile: `Name: ${profile.name}, Age: ${profile.age}, Conditions: ${profile.condition}, Allergies: ${profile.allergies}`,
            language: language // <--- SEND CHOSEN LANGUAGE
          }),
        });
        if (!res.ok) throw new Error("Backend Chat Failed");
        data = await res.json();
      }

      // 5. Update UI with Bot Response
      const botMsg: Message = { role: "bot", content: data.response, sources: data.sources };
      setMessages((prev) => [...prev, botMsg]);

      // 6. Save Bot Message to Supabase
      if (user && activeId) {
        await supabase.from("chat_history").insert({
          user_id: user.id,
          session_id: activeId,
          role: "bot",
          content: data.response
        });
      }

    } catch (e) {
      console.error(e);
      setMessages((prev) => [...prev, { role: "bot", content: "⚠️ Error: Is the Backend running?" }]);
    } finally {
      setChatLoading(false);
    }
  };

  // --- VOICE LOGIC ---
  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) { alert("Browser not supported."); return; }
    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event: any) => setInput(prev => prev + " " + event.results[0][0].transcript);
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    recognition.start();
  };

  const speakText = (text: string) => {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    window.speechSynthesis.speak(utterance);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  // --- SIDEBAR UI ---
  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-black text-white p-4">
      <Button
        onClick={() => { setCurrentSessionId(null); setMessages([]); }}
        className="w-full justify-start gap-2 bg-zinc-800 hover:bg-zinc-700 text-white mb-4 border border-zinc-700"
      >
        <Plus size={16} /> New Chat
      </Button>

      <div className="flex-1 overflow-y-auto space-y-1">
        <p className="text-xs text-zinc-500 font-semibold px-2 mb-2">History</p>
        {sessions.map((session) => (
          <div
            key={session.id}
            onClick={() => setCurrentSessionId(session.id)}
            className={`group flex items-center justify-between px-3 py-2 text-sm rounded-lg cursor-pointer transition-colors ${currentSessionId === session.id ? "bg-zinc-800 text-white" : "text-zinc-400 hover:bg-zinc-900 hover:text-white"
              }`}
          >
            <div className="flex items-center gap-2 truncate">
              <MessageSquare size={14} />
              <span className="truncate max-w-[140px]">{session.title}</span>
            </div>
            {/* Delete button appears on hover */}
            <button
              onClick={(e) => deleteSession(e, session.id)}
              className="opacity-0 group-hover:opacity-100 text-zinc-500 hover:text-red-500"
            >
              <Trash2 size={12} />
            </button>
          </div>
        ))}
      </div>

      <div className="border-t border-zinc-800 pt-4 mt-auto space-y-2">
        <div className="mt-auto px-2 mb-4">
          <label className="text-xs text-zinc-500 font-semibold mb-2 block">Output Language</label>
          <div className="grid grid-cols-2 gap-2">
            {["English", "Hindi", "Tamil", "Telugu"].map((lang) => (
              <button
                key={lang}
                onClick={() => setLanguage(lang)}
                className={`text-xs py-2 rounded-md border transition-colors ${
                  language === lang
                    ? "bg-teal-600 text-white border-teal-600"
                    : "bg-zinc-900 text-zinc-400 border-zinc-700 hover:border-zinc-500"
                }`}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>

        <Button
          variant="ghost"
          className="w-full justify-start gap-2 text-zinc-400 hover:text-white"
          onClick={() => setIsProfileOpen(true)}
        >
          <Settings size={16} /> Patient Profile
        </Button>
        {user?.email === ADMIN_EMAIL && (
          <Link href="/admin" className="block w-full">
            <Button className="w-full justify-start gap-2 bg-red-900/30 text-red-400 border border-red-900/50">
              <ShieldCheck size={16} /> Admin Panel
            </Button>
          </Link>
        )}
        <div className="flex items-center gap-3 px-2 py-2">
          <Avatar className="h-8 w-8 bg-zinc-700"><AvatarFallback className="text-white"><User size={14} /></AvatarFallback></Avatar>
          <div className="flex-1 overflow-hidden">
            <p className="text-sm font-medium truncate text-zinc-300">{user?.email}</p>
          </div>
        </div>
        <Button variant="destructive" className="w-full justify-start gap-2" onClick={handleLogout}>
          <LogOut size={16} /> Log out
        </Button>
      </div>
    </div>
  );

  if (loading) return <div className="h-screen bg-zinc-900 flex items-center justify-center text-white">Loading...</div>;

  return (
    <div className="flex h-screen bg-white dark:bg-zinc-900">
      {/* DESKTOP SIDEBAR */}
      <div className="hidden md:block w-[260px] flex-shrink-0"><SidebarContent /></div>

      {/* MAIN CONTENT */}
      <div className="flex-1 flex flex-col h-full relative">
        <header className="sticky top-0 z-10 flex items-center p-2 md:hidden bg-white border-b">
          <Sheet>
            <SheetTrigger asChild><Button variant="ghost" size="icon"><Menu /></Button></SheetTrigger>
            <SheetContent side="left" className="p-0 w-[260px] bg-black border-r-zinc-800 text-white"><SidebarContent /></SheetContent>
          </Sheet>
          <span className="font-semibold ml-2">Medical AI</span>
        </header>

        <div className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto w-full pt-10 pb-32 px-4 md:px-0">

            {/* EMPTY STATE (Only if no session active OR empty session) */}
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-[50vh] text-center space-y-4">
                <div className="bg-white p-4 rounded-full shadow-sm border"><Bot size={40} className="text-zinc-800" /></div>
                <h2 className="text-2xl font-bold text-zinc-800">
                  {currentSessionId ? "Start this chat" : "How can I help you today?"}
                </h2>
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} className={`flex gap-4 mb-6 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                {m.role === "bot" && (
                  <div className="w-8 h-8 rounded-full bg-teal-600 flex items-center justify-center flex-shrink-0 mt-1">
                    <Bot size={18} className="text-white" />
                  </div>
                )}

                <div className={`max-w-[85%] md:max-w-[75%] space-y-2 ${m.role === "user" ? "bg-zinc-100 text-zinc-800 px-5 py-3 rounded-3xl rounded-tr-sm" : "text-zinc-800 pt-1"
                  }`}>
                  {m.role === "user" ? (
                    <div className="whitespace-pre-wrap">{m.content}</div>
                  ) : (
                    <div>
                      <div className="prose prose-zinc max-w-none text-base leading-relaxed">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-zinc-400 hover:text-zinc-800" onClick={() => speakText(m.content)}><Volume2 size={14} /></Button>
                        {m.sources && m.sources.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {m.sources.map((src, idx) => (
                              <span key={idx} className="bg-zinc-100 border border-zinc-200 text-zinc-500 text-xs px-2 py-0.5 rounded-full truncate max-w-[150px]">📄 {src}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {m.role === "user" && <div className="w-8 h-8 rounded-full bg-zinc-200 flex items-center justify-center flex-shrink-0 mt-1"><User size={18} className="text-zinc-500" /></div>}
              </div>
            ))}

            {chatLoading && (
              <div className="flex gap-4 mb-6">
                <div className="w-8 h-8 rounded-full bg-teal-600 flex items-center justify-center flex-shrink-0"><Bot size={18} className="text-white" /></div>
                <div className="flex items-center gap-1 pt-2">
                  <span className="w-2 h-2 bg-zinc-400 rounded-full animate-bounce"></span>
                  <span className="w-2 h-2 bg-zinc-400 rounded-full animate-bounce delay-75"></span>
                  <span className="w-2 h-2 bg-zinc-400 rounded-full animate-bounce delay-150"></span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* INPUT BAR AREA */}
        <div className="absolute bottom-0 left-0 w-full bg-gradient-to-t from-white via-white to-transparent pt-10 pb-6 px-4">
          <div className="max-w-3xl mx-auto relative space-y-2">

            {/* ATTACHMENT PREVIEW */}
            {attachment && (
              <div className="flex items-center gap-2 bg-zinc-100 w-fit px-3 py-2 rounded-lg border">
                <FileText size={14} className="text-blue-500" />
                <span className="text-xs font-medium truncate max-w-[200px]">{attachment.name}</span>
                <button onClick={() => setAttachment(null)} className="text-zinc-500 hover:text-red-500">
                  <X size={14} />
                </button>
              </div>
            )}

            <div className={`relative flex items-center bg-white border shadow-xl rounded-2xl overflow-hidden transition-all ${isListening ? "border-red-500 ring-1 ring-red-500" : "border-zinc-200 focus-within:ring-1 focus-within:ring-zinc-300"}`}>

              {/* ATTACH BUTTON */}
              <div className="relative">
                <input
                  type="file"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  onChange={(e) => setAttachment(e.target.files?.[0] || null)}
                // accept="image/*, .pdf"
                />
                <Button variant="ghost" size="icon" className="ml-1 text-zinc-500 hover:bg-zinc-100">
                  <Paperclip size={20} />
                </Button>
              </div>

              {/* MIC BUTTON */}
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleListening}
                className={`h-10 w-10 rounded-full ${isListening ? "bg-red-100 text-red-600 animate-pulse" : "text-zinc-500 hover:bg-zinc-100"}`}
              >
                {isListening ? <MicOff size={20} /> : <Mic size={20} />}
              </Button>

              <Input
                className="border-0 shadow-none focus-visible:ring-0 py-6 pl-2 pr-12 text-base bg-transparent"
                placeholder={attachment ? "Ask about this file..." : (isListening ? "Listening..." : "Message Medical AI...")}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                disabled={chatLoading}
              />

              <Button
                onClick={sendMessage}
                disabled={(!input.trim() && !attachment) || chatLoading}
                size="icon"
                className="absolute right-2 bg-zinc-900 hover:bg-zinc-700 h-8 w-8 rounded-lg"
              >
                {chatLoading ? <Square size={12} fill="white" /> : <Send size={16} />}
              </Button>
            </div>
            <p className="text-center text-xs text-zinc-400 mt-3">Medical AI can make mistakes.</p>
          </div>
        </div>

      </div>

      {/* PROFILE DIALOG */}
      <Dialog open={isProfileOpen} onOpenChange={setIsProfileOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Patient Profile</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            {/* Add this Name Input first */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Patient Name</label>
              <Input
                value={profile.name}
                onChange={e => setProfile({...profile, name: e.target.value})}
                placeholder="e.g. John Doe"
              />
            </div>

            <div className="grid grid-cols-4 items-center gap-4">
              <label htmlFor="age" className="text-right">
                Age
              </label>
              <Input
                id="age"
                value={profile.age}
                onChange={(e) => setProfile({ ...profile, age: e.target.value })}
                className="col-span-3"
                placeholder="Enter your age"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <label htmlFor="condition" className="text-right">
                Conditions
              </label>
              <Input
                id="condition"
                value={profile.condition}
                onChange={(e) => setProfile({ ...profile, condition: e.target.value })}
                className="col-span-3"
                placeholder="e.g., Diabetes, Hypertension"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <label htmlFor="allergies" className="text-right">
                Allergies
              </label>
              <Input
                id="allergies"
                value={profile.allergies}
                onChange={(e) => setProfile({ ...profile, allergies: e.target.value })}
                className="col-span-3"
                placeholder="e.g., Penicillin, Nuts"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              onClick={() => {
                localStorage.setItem("patientProfile", JSON.stringify(profile));
                setIsProfileOpen(false);
              }}
            >
              Save Profile
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
