import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import MembershipForm from '../../components/memberships/MembershipForm';
import membershipService from '../../services/membershipService';

export default function EditMembership() {
  const { id } = useParams();
  const [membership, setMembership] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await membershipService.getMembership(id);
        if (mounted) setMembership(res.data?.data || null);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to load membership details.');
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
    <DashboardLayout title="Edit Membership">
      {loading ? (
        <Loader label="Loading membership..." />
      ) : !membership ? (
        <div className="card py-12 text-center text-sm text-slate-500">
          Membership record not found.
        </div>
      ) : (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-marine">
              Edit Membership · {membership.membershipCode}
            </h1>
            <p className="text-sm text-slate-500">
              Update membership details, included programs, status, and assigned students.
            </p>
          </div>

          <MembershipForm mode="edit" initialData={membership} />
        </div>
      )}
    </DashboardLayout>
  );
}
