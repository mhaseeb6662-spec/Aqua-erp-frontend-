import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import MembershipPackageForm from '../../components/memberships/MembershipPackageForm';
import membershipPackageService from '../../services/membershipPackageService';

export default function EditMembershipPackage() {
  const { id } = useParams();
  const [pkg, setPkg] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await membershipPackageService.getPackage(id);
        if (mounted) setPkg(res.data?.data || null);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to load package details.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [id]);

  return (
    <DashboardLayout title="Edit Membership Package">
      {loading ? (
        <Loader label="Loading package..." />
      ) : !pkg ? (
        <div className="card py-12 text-center text-sm text-slate-500">
          Membership package not found.
        </div>
      ) : (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-marine">
              Edit Package · {pkg.packageCode}
            </h1>
            <p className="text-sm text-slate-500">
              Update package details and linked programs. Previous versions are preserved in revision history.
            </p>
          </div>

          <MembershipPackageForm mode="edit" initialData={pkg} />
        </div>
      )}
    </DashboardLayout>
  );
}
