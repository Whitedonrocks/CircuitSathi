import { useState } from 'react';
import { Upload, X, Image as ImageIcon } from 'lucide-react';
import { uploadsApi } from '../../api';
import { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function ImageUploader({
  photos = [],
  onChange,
  max = 5,
  required = false,
  error = '',
  label = 'Product Photos',
}) {
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const { showToast } = useToast();

  const processFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    if (photos.length + files.length > max) {
      showToast(`Maximum ${max} photos allowed.`, 'warning');
      return;
    }
    setUploading(true);
    try {
      const res = await uploadsApi.images(files);
      onChange([...photos, ...(res.data.data || [])]);
      showToast('Image(s) uploaded.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleInput = async (e) => {
    await processFiles(e.target.files);
    e.target.value = '';
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (uploading || photos.length >= max) return;
    await processFiles(e.dataTransfer.files);
  };

  const removeAt = (idx) => {
    onChange(photos.filter((_, i) => i !== idx));
  };

  const disabled = uploading || photos.length >= max;

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs uppercase tracking-widest font-medium text-base-content/80">
          {label} {required && <span className="text-error">*</span>}
        </span>
        <span className="font-mono text-xs text-base-content/60 tabular-nums">
          {photos.length} / {max}
        </span>
      </div>

      <label
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed px-5 py-8 text-center transition-all duration-200 ${
          disabled
            ? 'border-base-300/60 bg-base-200/40 opacity-60 cursor-not-allowed'
            : dragActive
              ? 'border-primary bg-primary/10 scale-[1.01] cursor-copy'
              : error
                ? 'border-error/70 bg-error/5 hover:border-error cursor-pointer'
                : 'border-base-300/80 bg-base-100/70 hover:bg-base-100 hover:border-primary/70 hover:shadow-sm cursor-pointer'
        }`}
      >
        <div className="size-12 rounded-full bg-base-200/80 shadow-sm flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
          {uploading ? (
            <span className="loading loading-spinner loading-sm text-primary" />
          ) : (
            <Upload className="size-5 text-base-content/75" aria-hidden="true" />
          )}
        </div>
        <div className="space-y-0.5">
          <p className="text-sm font-medium">
            {uploading
              ? 'Uploading & verifying image...'
              : photos.length >= max
                ? 'Maximum photos attached'
                : 'Drop photos here, or click to browse'}
          </p>
          <p className="text-xs text-base-content/60">
            JPEG, PNG, or WebP · max 5 MB each · {required ? 'at least 1 required' : `up to ${max} photos`}
          </p>
        </div>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={handleInput}
          disabled={disabled}
          className="hidden"
        />
      </label>

      {error && <p className="text-xs text-error font-medium">{error}</p>}

      {photos.length > 0 ? (
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
          {photos.map((p, idx) => (
            <div
              key={p.publicId || p.url || idx}
              className="relative aspect-square rounded-xl bg-base-200 shadow-sm overflow-hidden group transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <img
                src={p.url}
                alt={`Uploaded preview ${idx + 1}`}
                className="w-full h-full object-cover"
              />
              {idx === 0 && (
                <span className="absolute bottom-1.5 left-1.5 rounded-full bg-neutral/85 text-neutral-content font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 shadow-sm">
                  Cover
                </span>
              )}
              <button
                type="button"
                onClick={() => removeAt(idx)}
                className="btn btn-xs btn-circle btn-error absolute top-1.5 right-1.5 shadow-sm opacity-95 hover:scale-110 transition-transform"
                aria-label={`Remove image ${idx + 1}`}
              >
                <X className="size-3" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-2 text-xs text-base-content/55">
          <ImageIcon className="size-3.5 shrink-0" aria-hidden="true" />
          <span>Clear photos of your actual board/pins help Admin approve faster.</span>
        </div>
      )}
    </div>
  );
}
