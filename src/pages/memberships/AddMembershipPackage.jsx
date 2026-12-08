import DashboardLayout from '../../components/layout/DashboardLayout';
import MembershipPackageForm from '../../components/memberships/MembershipPackageForm';

export default function AddMembershipPackage() {
  return (
    <DashboardLayout title="Create Membership Package">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-marine">
            Create Membership Package
          </h1>
          <p className="text-sm text-slate-500">
            Combine multiple existing programs into a reusable membership package.
          </p>
        </div>

        <MembershipPackageForm mode="create" />
      </div>
    </DashboardLayout>
  );
}
