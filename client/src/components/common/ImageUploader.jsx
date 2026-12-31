import { useState } from 'react';
import { Upload, X } from 'lucide-react';
import { uploadsApi } from '../../api';
import { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function ImageUploader({ photos = [], onChange, max = 5, label = 'Photos (JPEG/PNG/WebP, max 5 MB)' }) {
  const [uploading, setUploading] = useState(false);
  const { showToast } = useToast();

  const handleFiles = async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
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
      e.target.value = '';
    }
  };

  const removeAt = (idx) => {
    onChange(photos.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-xs text-base-content/60">{photos.length}/{max}</span>
      </div>

      <label className="btn btn-sm btn-outline gap-2">
        <Upload className="w-4 h-4" />
        <span>{uploading ? 'Uploading...' : 'Select Image(s)'}</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={handleFiles}
          disabled={uploading || photos.length >= max}
          className="hidden"
        />
      </label>

      {photos.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {photos.map((p, idx) => (
            <div key={p.publicId || p.url || idx} className="relative w-20 h-20 rounded-lg overflow-hidden border border-base-300">
              <img src={p.url} alt={`Upload ${idx + 1}`} className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => removeAt(idx)}
                className="btn btn-xs btn-circle btn-error absolute top-1 right-1"
                aria-label="Remove image"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
