"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { Upload, FileText, CheckCircle, AlertCircle, Loader2, Lock, ArrowLeft, Book, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import Link from "next/link";

const ADMIN_EMAIL = "msj72359@gmail.com";

export default function AdminPanel() {
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState<{ success: boolean; msg: string } | null>(null);
  const [existingFiles, setExistingFiles] = useState<string[]>([]);
  const router = useRouter();

  const getApiUrl = () => "/api";

  useEffect(() => {
    const checkAdmin = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.push("/login"); return; }
      if (session.user.email !== ADMIN_EMAIL) {
        alert("⛔ Access Denied");
        router.push("/");
        return;
      }
      setLoadingAuth(false);
      fetchFiles();
    };
    checkAdmin();
  }, [router]);

  const fetchFiles = async () => {
    try {
      const res = await fetch(`${getApiUrl()}/files`);
      const data = await res.json();
      setExistingFiles(data.files || []);
    } catch (e) {
      console.error("Backend offline");
    }
  };

  // --- DELETE FUNCTION ---
  const handleDelete = async (filename: string) => {
    if(!confirm(`Are you sure you want to delete "${filename}"?`)) return;

    try {
      const res = await fetch(`${getApiUrl()}/files/${filename}`, { method: "DELETE" });
      if (res.ok) {
        fetchFiles(); // Refresh list
      } else {
        alert("Failed to delete.");
      }
    } catch(e) {
      alert("Error connecting to backend.");
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setStatus(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch(`${getApiUrl()}/upload`, { method: "POST", body: formData });
      const data = await res.json();
      if (res.ok) {
        setStatus({ success: true, msg: `Success! Added ${data.chunks} chunks.` });
        fetchFiles();
        setFile(null);
      } else {
        setStatus({ success: false, msg: "Upload failed." });
      }
    } catch (e) {
      setStatus({ success: false, msg: "Error: Backend not running." });
    } finally {
      setUploading(false);
    }
  };

  if (loadingAuth) return <div className="flex h-screen items-center justify-center text-white bg-slate-900">Verifying...</div>;

  return (
    <div className="min-h-screen bg-slate-900 p-8 flex justify-center items-start pt-20">
      <div className="w-full max-w-2xl space-y-8">
        
        <div className="flex justify-between items-center text-white">
          <h1 className="text-3xl font-bold flex items-center gap-3"><Lock className="text-red-500" /> Admin Panel</h1>
          <Link href="/"><Button variant="outline" className="text-white border-slate-600 hover:bg-slate-800"><ArrowLeft className="mr-2 h-4 w-4" /> Back to Chat</Button></Link>
        </div>

        <Card className="p-8 bg-slate-800 border-slate-700 text-white shadow-2xl">
          <h2 className="text-xl font-semibold mb-6 flex items-center gap-2"><Upload className="text-blue-400" /> Upload New Knowledge</h2>
          
          <div className="border-2 border-dashed border-slate-600 rounded-xl p-8 flex flex-col items-center justify-center bg-slate-900/50 hover:bg-slate-900 transition-colors relative">
            <Input type="file" accept=".pdf, .png, .jpg, .jpeg, .mp3, .mp4" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            {file ? (
              <div className="text-center"><FileText className="w-12 h-12 text-green-500 mx-auto mb-2" /><p className="text-green-400 font-semibold text-lg">{file.name}</p><p className="text-slate-500 text-sm">{(file.size / 1024 / 1024).toFixed(2)} MB</p></div>
            ) : (
              <div className="text-center"><FileText className="w-12 h-12 text-slate-500 mx-auto mb-2" /><p className="text-slate-300 font-medium">Click or Drag Files here</p><p className="text-slate-500 text-sm">PDF, Images, Video/Audio</p></div>
            )}
          </div>

          <Button onClick={handleUpload} disabled={!file || uploading} className="w-full mt-6 bg-blue-600 hover:bg-blue-700 py-6 text-lg">
            {uploading ? <Loader2 className="animate-spin mr-2" /> : <Upload className="mr-2" />}{uploading ? "Processing..." : "Upload to Brain"}
          </Button>

          {status && (<div className={`mt-4 p-4 rounded-lg flex items-center gap-2 ${status.success ? "bg-green-900/30 text-green-400 border border-green-800" : "bg-red-900/30 text-red-400 border border-red-800"}`}>{status.success ? <CheckCircle size={20} /> : <AlertCircle size={20} />}<p>{status.msg}</p></div>)}
        </Card>

        {/* LIBRARY LIST WITH DELETE BUTTON */}
        <Card className="p-8 bg-slate-800 border-slate-700 text-white shadow-xl">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2"><Book className="text-teal-400" /> Current Library</h2>
          <div className="space-y-2">
            {existingFiles.length === 0 ? (
              <p className="text-slate-500 italic">No files uploaded yet.</p>
            ) : (
              existingFiles.map((name, i) => (
                <div key={i} className="group p-3 bg-slate-900/50 rounded-lg flex items-center justify-between border border-slate-700 hover:border-slate-500 transition-all">
                  <div className="flex items-center gap-3">
                    <FileText size={18} className="text-blue-400" />
                    <span className="text-slate-200">{name}</span>
                  </div>
                  {/* DELETE BUTTON */}
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleDelete(name)}
                    className="text-slate-500 hover:text-red-500 hover:bg-red-900/20 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              ))
            )}
          </div>
        </Card>

      </div>
    </div>
  );
}
