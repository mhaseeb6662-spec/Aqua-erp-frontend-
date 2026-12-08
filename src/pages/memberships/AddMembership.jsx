import DashboardLayout from '../../components/layout/DashboardLayout';
import MembershipForm from '../../components/memberships/MembershipForm';

export default function AddMembership() {
  return (
    <DashboardLayout title="Add Membership">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-marine">
            Add Membership
          </h1>
          <p className="text-sm text-slate-500">
            Configure a new membership, link academy programs, and optionally assign students.
          </p>
        </div>

        <MembershipForm mode="create" />
      </div>
    </DashboardLayout>
  );
}
