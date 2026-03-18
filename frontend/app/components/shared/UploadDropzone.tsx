"use client";
import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, FileText, X, CheckCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { profilesApi } from "@/lib/api";
import { toast } from "sonner";

interface UploadDropzoneProps {
  onSuccess?: (profileIds: string[]) => void;
}

interface FileEntry {
  file: File;
  status: "pending" | "uploading" | "done" | "error";
  error?: string;
}

export function UploadDropzone({ onSuccess }: UploadDropzoneProps) {
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [uploading, setUploading] = useState(false);

  const onDrop = useCallback((accepted: File[]) => {
    setFiles((prev) => [
      ...prev,
      ...accepted.map((f) => ({ file: f, status: "pending" as const })),
    ]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
      "application/msword": [".doc"],
    },
    maxSize: 10 * 1024 * 1024,
  });

  const removeFile = (idx: number) =>
    setFiles((prev) => prev.filter((_, i) => i !== idx));

  const handleUpload = async () => {
    if (!files.length) return;
    setUploading(true);
    const pending = files.filter((f) => f.status === "pending");
    try {
      const res = await profilesApi.upload(pending.map((f) => f.file));
      const { queued, profile_ids } = res.data;
      setFiles((prev) =>
        prev.map((f) =>
          f.status === "pending" ? { ...f, status: "done" } : f
        )
      );
      toast.success(`${queued} resume${queued > 1 ? "s" : ""} queued for parsing`);
      onSuccess?.(profile_ids);
    } catch (err: any) {
      toast.error("Upload failed: " + (err.response?.data?.detail || err.message));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div
        {...getRootProps()}
        className={cn(
          "border-2 border-dashed border-gs-border rounded-xl2 p-8 text-center cursor-pointer transition-colors",
          isDragActive && "border-gs-accent bg-gs-accent/5"
        )}
      >
        <input {...getInputProps()} />
        <Upload className="mx-auto mb-3 text-gs-muted" size={28} />
        <p className="text-[13px] font-medium text-gs-text mb-1">
          {isDragActive ? "Drop resumes here" : "Drag & drop resumes"}
        </p>
        <p className="text-[11px] text-gs-muted">PDF, DOCX · up to 50 files · max 10MB each</p>
      </div>

      {files.length > 0 && (
        <div className="space-y-2 max-h-56 overflow-y-auto">
          {files.map((entry, i) => (
            <div key={i} className="flex items-center gap-3 bg-gs-card border border-gs-border rounded-lg px-3 py-2">
              <FileText size={14} className="text-gs-lavender shrink-0" />
              <span className="flex-1 text-[12px] text-gs-text truncate">{entry.file.name}</span>
              <span className="text-[10px] text-gs-muted">{(entry.file.size / 1024).toFixed(0)}KB</span>
              {entry.status === "done" && <CheckCircle size={14} className="text-score-high" />}
              {entry.status === "uploading" && <Loader2 size={14} className="text-gs-lavender animate-spin" />}
              {entry.status === "pending" && (
                <button onClick={() => removeFile(i)} className="text-gs-muted hover:text-score-low">
                  <X size={13} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {files.some((f) => f.status === "pending") && (
        <button
          className="btn-primary w-full flex items-center justify-center gap-2"
          onClick={handleUpload}
          disabled={uploading}
        >
          {uploading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
          {uploading ? "Uploading…" : `Upload ${files.filter((f) => f.status === "pending").length} resume${files.filter((f) => f.status === "pending").length > 1 ? "s" : ""}`}
        </button>
      )}
    </div>
  );
}
