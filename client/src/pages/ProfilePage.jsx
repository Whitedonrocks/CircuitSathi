import { useState } from 'react';
import { authApi } from '../api';
import { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePageTitle } from '../hooks/usePageTitle';

export default function ProfilePage() {
  usePageTitle('My Profile');
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await authApi.updateMe({ name, phone });
      await refreshUser();
      showToast('Profile updated!', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl font-bold">My Profile</h1>
      <div className="card bg-base-100 border border-base-300 p-6 space-y-4">
        <div className="text-sm space-y-1">
          <div><strong>Email:</strong> {user?.email}</div>
          <div><strong>Role:</strong> <span className="badge badge-outline badge-xs uppercase">{user?.role}</span></div>
          <div>
            <strong>Seller Stats:</strong> Rating {user?.sellerStats?.avgRating?.toFixed(1) || 'New'} ({user?.sellerStats?.reviewCount || 0} reviews) · {user?.sellerStats?.completedOrders || 0} completed orders
          </div>
        </div>
        <div className="divider my-1" />
        <form onSubmit={handleSave} className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Full Name</span>
            <input required className="input input-sm input-bordered w-full" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Phone Number</span>
            <input required className="input input-sm input-bordered w-full" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}
